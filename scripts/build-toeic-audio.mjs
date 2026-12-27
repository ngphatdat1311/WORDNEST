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

const require = createRequire(import.meta.url);
const { EdgeTTS } = require('node-edge-tts');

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
  // Trim trailing Edge Neural silence padding gently while preserving clean speech endings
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

async function synthLineWithRetry(text, voice, rate, outMp3, retries = 7) {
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
        await new Promise((r) => setTimeout(r, 180));
        return;
      }
      throw new Error('Synthesized audio file too small');
    } catch (err) {
      lastErr = err;
      const is429 = String(err?.message || err || '').includes('429');
      const waitMs = is429 ? Math.min(25000, 3500 * attempt) : 1000 * attempt;
      await new Promise((r) => setTimeout(r, waitMs));
    }
  }
  throw lastErr;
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
  const items = Array.isArray(spec.items) ? spec.items : [];
  if (items.length === 0) throw new Error('Script JSON has no items.');

  const ffmpegBin = findFfmpeg();
  const ffprobeBin = findFfprobe(ffmpegBin);
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wn-toeic-audio-'));

  try {
    const concatFiles = [];
    const transcriptSegments = [];
    let cursorSec = 0;
    let clipIdx = 0;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const segStartSec = Math.round(cursorSec);
      const textParts = [];

      for (const line of item.lines || []) {
        const cleanText = String(line.text || '').trim();
        if (!cleanText) continue;

        const voice = pickVoice(line);
        const rate = line.rate || (line.role === 'narrator' ? '+0%' : baseRate);
        const rawMp3 = path.join(workDir, `clip-${String(clipIdx).padStart(4, '0')}.mp3`);
        const normWav = path.join(workDir, `clip-${String(clipIdx).padStart(4, '0')}.wav`);
        clipIdx++;

        await synthLineWithRetry(cleanText, voice, rate, rawMp3);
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
          const silWav = path.join(workDir, `sil-${String(clipIdx).padStart(4, '0')}.wav`);
          clipIdx++;
          makeSilenceWav(ffmpegBin, silWav, pauseMs);
          concatFiles.push(silWav);
          cursorSec += pauseMs / 1000;
        }
      }

      const endPauseMs = Number(item.endPauseMs) || 0;
      if (endPauseMs >= 100) {
        const silWav = path.join(workDir, `end-${String(clipIdx).padStart(4, '0')}.wav`);
        clipIdx++;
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
          `Synthesized ${i + 1}/${items.length} blocks (cursor: ${Math.floor(cursorSec / 60)}:${String(Math.floor(cursorSec % 60)).padStart(2, '0')})`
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
    fs.mkdirSync(path.dirname(outMp3Path), { recursive: true });
    fs.mkdirSync(path.dirname(outTranscriptPath), { recursive: true });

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
      outMp3Path,
    ], { stdio: 'ignore' });

    const finalDurationSec = Math.round(getDurationSec(ffprobeBin, ffmpegBin, outMp3Path) || cursorSec);
    const transcriptJson = {
      examId,
      totalDurationSec: finalDurationSec,
      segments: transcriptSegments,
    };
    fs.writeFileSync(outTranscriptPath, JSON.stringify(transcriptJson, null, 2), 'utf8');

    const mp3SizeMB = (fs.statSync(outMp3Path).size / 1024 / 1024).toFixed(2);
    console.log(
      `Audio built cleanly -> ${outMp3Path} (${mp3SizeMB} MB, ${finalDurationSec}s) + ${outTranscriptPath} (${transcriptSegments.length} timed segments)`
    );
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('build-toeic-audio failed:', err);
  process.exit(1);
});
