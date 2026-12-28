#!/usr/bin/env node
/**
 * WordNest Multi-Accent TOEIC Listening Audio & Timed Transcript Builder
 *
 * Synthesizes an authentic ETS-format Listening MP3 with 4 international accents
 * (US, UK, AU, CA — Male & Female speakers via Microsoft Neural Edge TTS), inserts
 * exam-authentic silence pauses via ffmpeg, concatenates into 1 seamless MP3, and
 * emits an exact second-accurate Transcript JSON (`public/exams-transcripts/<examId>.json`)
 * so Cô My immediately knows what is spoken at every timestamp.
 *
 * Usage:
 *   node scripts/build-toeic-audio.mjs <script.json> <output.mp3> <output-transcript.json>
 *
 * Input JSON schema:
 * {
 *   "examId": "toeic-ai-750-t1-lc",
 *   "targetLevel": "750-850",
 *   "items": [
 *     {
 *       "part": "Part 1",
 *       "qStart": 1,
 *       "qEnd": 1,
 *       "lines": [
 *         { "role": "narrator", "accent": "US", "gender": "M", "text": "Number 1. Look at the picture marked number 1 in your test book.", "pauseAfterMs": 1200 },
 *         { "role": "speaker1", "accent": "AU", "gender": "F", "text": "(A) She is organizing folders on a desk.", "pauseAfterMs": 900 }
 *       ],
 *       "endPauseMs": 5000
 *     }
 *   ]
 * }
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);

export const MAX_LISTENING_AUDIO_DURATION_SEC = 2640; // 44m00s hard cap (leaves >=60s buffer inside 45m00s Listening window)
export const MAX_AUDIO_TRANSCRIPT_DRIFT_SEC = 2;
const TTS_CONCURRENCY = Math.max(1, Number(process.env.TTS_CONCURRENCY) || 4);

function formatMmSs(sec) {
  const safe = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * MR-18 strict build-time audio validity gate:
 * - ffprobeDurationSec <= 2640s (44m00s)
 * - |ffprobeDurationSec - transcript.totalDurationSec| <= 2s
 * - Q100.endSec <= 2640s (44m00s)
 */
export function validateBuiltToeicAudioDuration({
  examId,
  ffprobeDurationSec,
  transcript,
  maxDurationSec = MAX_LISTENING_AUDIO_DURATION_SEC,
  maxDriftSec = MAX_AUDIO_TRANSCRIPT_DRIFT_SEC,
}) {
  const errors = [];
  const label = String(examId || transcript?.examId || 'unknown-exam');
  const probe = Number(ffprobeDurationSec);
  const trTotal = Number(transcript?.totalDurationSec);
  const segments = Array.isArray(transcript?.segments) ? transcript.segments : [];

  if (!Number.isFinite(probe) || probe <= 0) {
    errors.push(
      `[MR-18] ${label}: ffprobeDurationSec must be a positive finite number (got ${String(ffprobeDurationSec)}).`
    );
  } else if (probe > maxDurationSec) {
    errors.push(
      `[MR-18] ${label}: ffprobeDurationSec=${probe.toFixed(2)}s (${formatMmSs(probe)}) exceeds hard cap ${maxDurationSec}s (${formatMmSs(maxDurationSec)}). Trim pauses or raise TTS rate before publishing.`
    );
  }

  if (!Number.isFinite(trTotal) || trTotal <= 0) {
    errors.push(
      `[MR-18] ${label}: transcript.totalDurationSec must be a positive finite number (got ${String(transcript?.totalDurationSec)}).`
    );
  } else if (Number.isFinite(probe) && Math.abs(probe - trTotal) > maxDriftSec) {
    errors.push(
      `[MR-18] ${label}: |ffprobeDurationSec (${probe.toFixed(2)}s) - transcript.totalDurationSec (${trTotal}s)| = ${Math.abs(probe - trTotal).toFixed(2)}s exceeds allowed drift ${maxDriftSec}s.`
    );
  }

  const q100Segments = segments.filter(
    (s) => Number(s?.qStart) <= 100 && Number(s?.qEnd) >= 100 && Number.isFinite(Number(s?.endSec))
  );
  let q100EndSec = null;
  if (q100Segments.length > 0) {
    q100EndSec = Math.max(...q100Segments.map((s) => Number(s.endSec)));
    if (q100EndSec > maxDurationSec) {
      errors.push(
        `[MR-18] ${label}: Q100.endSec=${q100EndSec}s (${formatMmSs(q100EndSec)}) exceeds hard cap ${maxDurationSec}s (${formatMmSs(maxDurationSec)}).`
      );
    }
  } else if (segments.length > 0) {
    const maxSegEnd = Math.max(
      ...segments.map((s) => Number(s?.endSec)).filter((n) => Number.isFinite(n))
    );
    if (Number.isFinite(maxSegEnd) && maxSegEnd > maxDurationSec) {
      errors.push(
        `[MR-18] ${label}: final segment endSec=${maxSegEnd}s (${formatMmSs(maxSegEnd)}) exceeds hard cap ${maxDurationSec}s (${formatMmSs(maxDurationSec)}).`
      );
    }
  }

  return {
    ok: errors.length === 0,
    examId: label,
    ffprobeDurationSec: probe,
    transcriptTotalDurationSec: trTotal,
    driftSec: Number.isFinite(probe) && Number.isFinite(trTotal) ? Math.abs(probe - trTotal) : null,
    q100EndSec,
    errors,
  };
}

export function assertBuiltToeicAudioValidity(params) {
  const result = validateBuiltToeicAudioDuration(params);
  if (!result.ok) {
    throw new Error(`TOEIC Listening audio build gate failed:\n- ${result.errors.join('\n- ')}`);
  }
  return result;
}

const VOICE_POOL = {
  US: {
    M: ['en-US-GuyNeural', 'en-US-ChristopherNeural', 'en-US-EricNeural'],
    F: ['en-US-JennyNeural', 'en-US-AriaNeural', 'en-US-MichelleNeural'],
  },
  UK: {
    M: ['en-GB-RyanNeural', 'en-GB-ThomasNeural'],
    F: ['en-GB-SoniaNeural', 'en-GB-LibbyNeural'],
  },
  AU: {
    M: ['en-AU-WilliamNeural'],
    F: ['en-AU-NatashaNeural'],
  },
  CA: {
    M: ['en-CA-LiamNeural'],
    F: ['en-CA-ClaraNeural'],
  },
};

const LEVEL_RATE_MAP = {
  '450-550': '-4%',
  '600-700': '+0%',
  '750-850': '+3%',
  '850-990': '+6%',
};

function findFfmpeg() {
  for (const bin of [
    process.env.FFMPEG_PATH,
    '/home/nguyendat/.local/bin/ffmpeg',
    '/usr/bin/ffmpeg',
    '/usr/local/bin/ffmpeg',
  ].filter(Boolean)) {
    if (fs.existsSync(bin)) return bin;
  }
  return 'ffmpeg';
}

function findFfprobe(ffmpegBin) {
  const sibling = path.join(path.dirname(ffmpegBin), 'ffprobe');
  if (fs.existsSync(sibling)) return sibling;
  return 'ffprobe';
}

function pickVoice(line) {
  if (line.voice && typeof line.voice === 'string') return line.voice;
  if (line.role === 'narrator') return 'en-US-GuyNeural';
  const accent = VOICE_POOL[String(line.accent || 'US').toUpperCase()] ? String(line.accent).toUpperCase() : 'US';
  const gender = String(line.gender || 'M').toUpperCase() === 'F' ? 'F' : 'M';
  const list = VOICE_POOL[accent][gender];
  const variant = Number(line.variant) || 0;
  return list[variant % list.length];
}

function getDurationSec(ffprobeBin, ffmpegBin, filePath) {
  try {
    const out = execFileSync(ffprobeBin, [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      filePath,
    ], { encoding: 'utf8' }).trim();
    const n = Number(out);
    if (Number.isFinite(n) && n > 0) return n;
  } catch {
    // Fallback to ffmpeg stderr duration parse if ffprobe is absent
    try {
      execFileSync(ffmpegBin, ['-i', filePath, '-f', 'null', '-'], { stdio: ['ignore', 'ignore', 'pipe'] });
    } catch (e) {
      const m = String(e.stderr || '').match(/Duration:\s*(\d+):(\d+):(\d+\.\d+)/);
      if (m) return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
    }
  }
  return 0;
}

function makeSilenceWav(ffmpegBin, outPath, durationMs) {
  const sec = Math.max(0.1, durationMs / 1000).toFixed(3);
  execFileSync(ffmpegBin, [
    '-y',
    '-f',
    'lavfi',
    '-i',
    'anullsrc=r=24000:cl=mono',
    '-t',
    sec,
    '-c:a',
    'pcm_s16le',
    outPath,
  ], { stdio: 'ignore' });
}

function toNormalizedWav(ffmpegBin, srcMp3, dstWav) {
  // Trim trailing Edge Neural silence padding (~0.75-0.85s) gently while preserving clean speech endings (0.08s tail)
  execFileSync(ffmpegBin, [
    '-y',
    '-i',
    srcMp3,
    '-af',
    'areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08,areverse',
    '-ar',
    '24000',
    '-ac',
    '1',
    '-c:a',
    'pcm_s16le',
    dstWav,
  ], { stdio: 'ignore' });
  // Safety fallback if an ultra-short/quiet clip ever trimmed empty
  if (!fs.existsSync(dstWav) || fs.statSync(dstWav).size < 2000) {
    execFileSync(ffmpegBin, [
      '-y',
      '-i',
      srcMp3,
      '-ar',
      '24000',
      '-ac',
      '1',
      '-c:a',
      'pcm_s16le',
      dstWav,
    ], { stdio: 'ignore' });
  }
}

async function synthLineWithRetry(text, voice, rate, outMp3, retries = 7) {
  const { EdgeTTS } = require('node-edge-tts');
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const tts = new EdgeTTS({
        voice,
        lang: voice.slice(0, 5),
        rate,
        outputFormat: 'audio-24khz-48kbitrate-mono-mp3',
        timeout: 25000,
      });
      await tts.ttsPromise(text, outMp3);
      if (fs.existsSync(outMp3) && fs.statSync(outMp3).size > 400) {
        await new Promise((r) => setTimeout(r, 120));
        return;
      }
      throw new Error('Synthesized audio file too small');
    } catch (err) {
      lastErr = err;
      const is429 = String(err?.message || err || '').includes('429');
      const jitterMs = Math.floor(Math.random() * 600);
      const waitMs = (is429 ? Math.min(25000, 3500 * attempt) : 1000 * attempt) + jitterMs;
      await new Promise((r) => setTimeout(r, waitMs));
    }
  }
  throw lastErr;
}

async function runWithConcurrency(tasks, concurrency, workerFn) {
  let nextIdx = 0;
  let completed = 0;
  const total = tasks.length;
  const workerCount = Math.min(Math.max(1, concurrency), total || 1);

  async function worker() {
    while (true) {
      const idx = nextIdx++;
      if (idx >= total) return;
      await workerFn(tasks[idx], idx);
      completed++;
      if (completed % 40 === 0 || completed === total) {
        console.log(`TTS synthesized ${completed}/${total} lines (concurrency=${workerCount})`);
      }
    }
  }

  await Promise.all(Array.from({ length: workerCount }, () => worker()));
}

async function main() {
  const [scriptPath, outputMp3, outputTranscript] = process.argv.slice(2);
  if (!scriptPath || !outputMp3 || !outputTranscript) {
    console.error(
      'Usage: node scripts/build-toeic-audio.mjs <script.json> <output.mp3> <output-transcript.json>'
    );
    process.exit(1);
  }

  const spec = JSON.parse(fs.readFileSync(path.resolve(scriptPath), 'utf8'));
  const examId = String(spec.examId || path.basename(outputMp3, '.mp3'));
  const baseRate = spec.rate || LEVEL_RATE_MAP[spec.targetLevel] || '+0%';
  const narratorRate = spec.narratorRate || '+0%';
  const items = Array.isArray(spec.items) ? spec.items : [];
  if (items.length === 0) throw new Error('Script JSON has no items.');

  const ffmpegBin = findFfmpeg();
  const ffprobeBin = findFfprobe(ffmpegBin);
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-toeic-audio-'));

  try {
    // Phase 1: Collect all spoken lines and synthesize raw MP3s with bounded concurrency
    const synthTasks = [];
    const itemLineEntries = items.map((item) => {
      const entries = [];
      for (const line of item.lines || []) {
        const cleanText = String(line.text || '').trim();
        if (!cleanText) continue;
        const taskIdx = synthTasks.length;
        const voice = pickVoice(line);
        const rate = line.rate || (line.role === 'narrator' ? narratorRate : baseRate);
        const rawMp3 = path.join(workDir, `clip-${String(taskIdx).padStart(4, '0')}.mp3`);
        const normWav = path.join(workDir, `clip-${String(taskIdx).padStart(4, '0')}.wav`);
        const entry = { line, cleanText, voice, rate, rawMp3, normWav };
        synthTasks.push(entry);
        entries.push(entry);
      }
      return entries;
    });

    await runWithConcurrency(synthTasks, TTS_CONCURRENCY, async (task) => {
      await synthLineWithRetry(task.cleanText, task.voice, task.rate, task.rawMp3);
    });

    // Phase 2: Deterministic sequential WAV normalization, silence insertion & exact timestamp assembly
    const concatFiles = [];
    const transcriptSegments = [];
    let cursorSec = 0;
    let silIdx = 0;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const segStartSec = Math.round(cursorSec);
      const textParts = [];

      for (const entry of itemLineEntries[i]) {
        const { line, cleanText, rawMp3, normWav } = entry;

        toNormalizedWav(ffmpegBin, rawMp3, normWav);
        const dur = getDurationSec(ffprobeBin, ffmpegBin, normWav);
        concatFiles.push(normWav);
        cursorSec += dur;

        const speakerPrefix =
          line.role === 'narrator'
            ? ''
            : `[${line.speaker || line.role || 'Speaker'} · ${String(line.accent || 'US').toUpperCase()}] `;
        textParts.push(`${speakerPrefix}${cleanText}`);

        const pauseMs = Number(line.pauseAfterMs) || 650;
        if (pauseMs >= 100) {
          const silWav = path.join(workDir, `sil-${String(silIdx++).padStart(4, '0')}.wav`);
          makeSilenceWav(ffmpegBin, silWav, pauseMs);
          concatFiles.push(silWav);
          cursorSec += pauseMs / 1000;
        }
      }

      const endPauseMs = Number(item.endPauseMs) || 0;
      if (endPauseMs >= 100) {
        const silWav = path.join(workDir, `end-${String(silIdx++).padStart(4, '0')}.wav`);
        makeSilenceWav(ffmpegBin, silWav, endPauseMs);
        concatFiles.push(silWav);
        cursorSec += endPauseMs / 1000;
      }

      const segEndSec = Math.max(segStartSec + 1, Math.round(cursorSec));
      if (typeof item.qStart === 'number' && typeof item.qEnd === 'number') {
        transcriptSegments.push({
          qStart: item.qStart,
          qEnd: item.qEnd,
          part: String(item.part || 'Listening'),
          startSec: segStartSec,
          endSec: segEndSec,
          text: textParts.join('\n'),
        });
      }

      if ((i + 1) % 10 === 0 || i === items.length - 1) {
        console.log(
          `Assembled ${i + 1}/${items.length} blocks (cursor: ${Math.floor(cursorSec / 60)}:${String(Math.floor(cursorSec % 60)).padStart(2, '0')})`
        );
      }
    }

    const listPath = path.join(workDir, 'concat.txt');
    fs.writeFileSync(
      listPath,
      concatFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'),
      'utf8'
    );

    const outMp3Path = path.resolve(outputMp3);
    const outTranscriptPath = path.resolve(outputTranscript);
    const tmpOutMp3Path = path.join(workDir, 'built-output.mp3');

    execFileSync(ffmpegBin, [
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      listPath,
      '-codec:a',
      'libmp3lame',
      '-ac',
      '1',
      '-b:a',
      '48k',
      '-ar',
      '24000',
      '-ac',
      '1',
      tmpOutMp3Path,
    ], { stdio: 'ignore' });

    const ffprobeDurationSec = getDurationSec(ffprobeBin, ffmpegBin, tmpOutMp3Path);
    const effectiveDurationSec = ffprobeDurationSec > 0 ? ffprobeDurationSec : cursorSec;
    const finalDurationSec = Math.round(effectiveDurationSec);
    const transcriptJson = {
      examId,
      totalDurationSec: finalDurationSec,
      segments: transcriptSegments,
    };

    // MR-18: Enforce strict build-time audio duration & transcript sync gates before writing output files
    assertBuiltToeicAudioValidity({
      examId,
      ffprobeDurationSec,
      transcript: transcriptJson,
    });

    fs.mkdirSync(path.dirname(outMp3Path), { recursive: true });
    fs.mkdirSync(path.dirname(outTranscriptPath), { recursive: true });
    fs.copyFileSync(tmpOutMp3Path, outMp3Path);
    fs.writeFileSync(outTranscriptPath, JSON.stringify(transcriptJson, null, 2), 'utf8');

    const mp3SizeMB = (fs.statSync(outMp3Path).size / 1024 / 1024).toFixed(2);
    console.log(
      `Audio built cleanly -> ${outMp3Path} (${mp3SizeMB} MB, ${ffprobeDurationSec.toFixed(2)}s / ${finalDurationSec}s) + ${outTranscriptPath} (${transcriptSegments.length} timed segments)`
    );
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

const isDirectRun =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  main().catch((err) => {
    console.error('build-toeic-audio failed:', err);
    process.exit(1);
  });
}
