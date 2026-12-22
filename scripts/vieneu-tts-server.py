#!/usr/bin/env python3
"""
WordNest Local VieNeu-TTS Studio Server (pnnbao97/VieNeu-TTS v3 Turbo · 48kHz · ONNX CPU)
- Zero PyTorch required (runs torch-free via ONNX Runtime INT8 on CPU)
- Native bilingual Vietnamese + English code-switching in ONE unified human voice
- Supports all 25 built-in VieNeu-TTS preset voices + instant 3-8s custom voice reference
- Binds strictly to 127.0.0.1:41939 with Host/Origin/Token protection

Usage:
  python3 scripts/vieneu-tts-server.py
"""

import asyncio
from contextlib import asynccontextmanager
import hmac
import io
import os
import re
import tempfile
import threading
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

import numpy as np
import soundfile as sf
import uvicorn
from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel

HOST = os.environ.get("WORDNEST_VIENEU_HOST", "127.0.0.1")
PORT = int(os.environ.get("WORDNEST_VIENEU_PORT", "41939"))
MODE = os.environ.get("WORDNEST_VIENEU_MODE", "v3turbo")
PRECISION = os.environ.get("WORDNEST_VIENEU_PRECISION", "int8")
DEFAULT_VOICE = os.environ.get("WORDNEST_VIENEU_VOICE", "Adam")
VIENEU_TOKEN = os.environ.get("WORDNEST_VIENEU_TOKEN", "").strip()
MAX_UPLOAD_BYTES = 15 * 1024 * 1024

_tts: Any = None
_tts_lock = threading.Lock()
_preset_list: List[Dict[str, str]] = []
_preset_cache: Dict[str, Any] = {}
_custom_ref_voice: Optional[Dict[str, Any]] = None
_custom_ref_name: Optional[str] = None
_load_time_sec: float = 0.0
_sample_rate: int = 48000


def _ensure_model_loaded() -> Any:
    global _tts, _preset_list, _load_time_sec, _sample_rate
    if _tts is not None:
        return _tts
    with _tts_lock:
        if _tts is not None:
            return _tts
        t0 = time.time()
        from vieneu import Vieneu

        kwargs: Dict[str, Any] = {}
        if MODE == "v3turbo":
            kwargs["precision"] = PRECISION
        _tts = Vieneu(mode=MODE, **kwargs)
        _sample_rate = int(getattr(_tts, "sample_rate", 48000))
        raw_voices = _tts.list_preset_voices() or []
        _preset_list = []
        for item in raw_voices:
            if isinstance(item, (list, tuple)) and len(item) >= 2:
                _preset_list.append({"label": str(item[0]), "id": str(item[1])})
            elif isinstance(item, str):
                _preset_list.append({"label": item, "id": item})
        _load_time_sec = round(time.time() - t0, 2)
        print(
            f"[WordNest VieNeu-TTS] Ready ({MODE}/{PRECISION}, {_sample_rate}Hz, "
            f"{len(_preset_list)} voices) in {_load_time_sec}s",
            flush=True,
        )
        return _tts


@asynccontextmanager
async def _lifespan(_app: FastAPI):
    # Warm ONNX model in background thread so event loop never blocks during startup
    await asyncio.to_thread(_ensure_model_loaded)
    yield


app = FastAPI(title="WordNest VieNeu-TTS Local Server", version="1.1.0", lifespan=_lifespan)


@app.middleware("http")
async def _guard_loopback_and_csrf(request: Request, call_next):
    host = (request.headers.get("host") or "").strip().lower()
    hostname = host.split(":")[0]
    if hostname not in ("127.0.0.1", "localhost", "[::1]"):
        return JSONResponse({"detail": "Forbidden host"}, status_code=403)

    origin = (request.headers.get("origin") or "").strip().lower()
    if origin and not (
        origin.startswith("http://127.0.0.1:")
        or origin.startswith("http://localhost:")
        or origin in ("http://127.0.0.1", "http://localhost")
    ):
        return JSONResponse({"detail": "Forbidden origin"}, status_code=403)

    if VIENEU_TOKEN and request.url.path != "/health":
        provided = (request.headers.get("x-wordnest-token") or "").strip()
        if not provided or not hmac.compare_digest(provided, VIENEU_TOKEN):
            return JSONResponse({"detail": "Unauthorized"}, status_code=401)

    return await call_next(request)


def _resolve_voice(voice_name: Optional[str]) -> Any:
    tts = _ensure_model_loaded()
    requested = (voice_name or DEFAULT_VOICE).strip()
    if requested == "__custom__" and _custom_ref_voice is not None:
        return _custom_ref_voice
    if requested in _preset_cache:
        return _preset_cache[requested]
    try:
        v = tts.get_preset_voice(requested)
        _preset_cache[requested] = v
        return v
    except Exception:
        fallback = DEFAULT_VOICE
        if fallback not in _preset_cache:
            _preset_cache[fallback] = tts.get_preset_voice(fallback)
        return _preset_cache[fallback]


class SynthesizeRequest(BaseModel):
    text: str
    voice: Optional[str] = None
    speed: Optional[float] = 1.0


class OpenAiSpeechRequest(BaseModel):
    input: str
    voice: Optional[str] = None
    model: Optional[str] = "vieneu-tts"
    speed: Optional[float] = 1.0


def _clip_at_sentence_boundary(text: str, max_len: int = 700) -> str:
    cleaned = " ".join(text.split()).strip()
    if len(cleaned) <= max_len:
        return cleaned
    window = cleaned[:max_len]
    for sep in (". ", "! ", "? ", "; ", ", ", " "):
        idx = window.rfind(sep)
        if idx >= max_len // 2:
            return window[: idx + 1].strip()
    return window.strip()


def _render_wav_bytes(text: str, voice_name: Optional[str], speed: Optional[float] = 1.0) -> bytes:
    cleaned = _clip_at_sentence_boundary(text, 700)
    if not cleaned:
        raise HTTPException(status_code=400, detail="Text is empty")

    tts = _ensure_model_loaded()
    with _tts_lock:
        voice_obj = _resolve_voice(voice_name)
        try:
            if speed is not None and abs(float(speed) - 1.0) >= 0.03:
                clamped_speed = max(0.8, min(1.3, float(speed)))
                audio = tts.infer(cleaned, voice=voice_obj, speed=clamped_speed)
            else:
                audio = tts.infer(cleaned, voice=voice_obj)
        except TypeError:
            # Older VieNeu builds without speed kwarg
            audio = tts.infer(cleaned, voice=voice_obj)

    arr = np.asarray(audio, dtype=np.float32)
    if arr.size == 0:
        raise HTTPException(status_code=500, detail="Empty audio output")

    buf = io.BytesIO()
    sf.write(buf, arr, _sample_rate, format="WAV", subtype="PCM_16")
    return buf.getvalue()


def _encode_reference_blocking(tmp_path: str, display_name: str) -> None:
    global _custom_ref_voice, _custom_ref_name
    tts = _ensure_model_loaded()
    with _tts_lock:
        speaker_emb, ref_codes = tts.encode_reference(tmp_path)
        _custom_ref_voice = {
            "speaker_emb": speaker_emb,
            "codes": ref_codes,
        }
        _custom_ref_name = display_name


@app.get("/health")
async def health() -> Dict[str, Any]:
    await asyncio.to_thread(_ensure_model_loaded)
    return {
        "ok": True,
        "engine": "VieNeu-TTS",
        "mode": MODE,
        "precision": PRECISION,
        "sampleRate": _sample_rate,
        "loadTimeSec": _load_time_sec,
        "defaultVoice": DEFAULT_VOICE,
        "customVoiceLoaded": _custom_ref_voice is not None,
        "customVoiceName": _custom_ref_name,
        "voices": _preset_list,
    }


@app.post("/synthesize")
async def synthesize(req: SynthesizeRequest) -> Response:
    t0 = time.time()
    wav_bytes = await asyncio.to_thread(_render_wav_bytes, req.text, req.voice, req.speed)
    ms = int((time.time() - t0) * 1000)
    safe_voice = re.sub(r"[^\x20-\x7E]", "", req.voice or DEFAULT_VOICE) or "preset"
    return Response(
        content=wav_bytes,
        media_type="audio/wav",
        headers={
            "X-TTS-Engine": f"vieneu-{MODE}-{PRECISION}",
            "X-TTS-Voice": safe_voice,
            "X-TTS-Latency-Ms": str(ms),
        },
    )


@app.post("/v1/audio/speech")
async def openai_speech(req: OpenAiSpeechRequest) -> Response:
    wav_bytes = await asyncio.to_thread(_render_wav_bytes, req.input, req.voice, req.speed)
    return Response(content=wav_bytes, media_type="audio/wav")


@app.post("/custom-voice")
async def upload_custom_voice(file: UploadFile = File(...)) -> JSONResponse:
    suffix = Path(file.filename or "ref.wav").suffix.lower()
    if suffix not in (".wav", ".mp3", ".flac", ".ogg", ".m4a"):
        suffix = ".wav"

    # Stream upload in bounded chunks to prevent OOM DoS before checking file size
    chunks: List[bytes] = []
    total_size = 0
    while True:
        chunk = await file.read(256 * 1024)
        if not chunk:
            break
        total_size += len(chunk)
        if total_size > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=413,
                detail="Audio mẫu vượt quá giới hạn 15MB (WAV/MP3/FLAC/OGG).",
            )
        chunks.append(chunk)

    if total_size < 1024:
        raise HTTPException(status_code=400, detail="Audio mẫu quá ngắn hoặc trống (tối thiểu 1KB).")

    raw = b"".join(chunks)
    display_name = (file.filename or "Giọng mẫu").strip()[:80]
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(raw)
            tmp_path = tmp.name
        await asyncio.to_thread(_encode_reference_blocking, tmp_path, display_name)
        return JSONResponse(
            {
                "ok": True,
                "customVoiceLoaded": True,
                "customVoiceName": _custom_ref_name,
            }
        )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Không đọc được file audio mẫu: {exc}") from exc
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.unlink(tmp_path)
            except OSError:
                pass


@app.delete("/custom-voice")
def clear_custom_voice() -> Dict[str, Any]:
    global _custom_ref_voice, _custom_ref_name
    _custom_ref_voice = None
    _custom_ref_name = None
    return {"ok": True, "customVoiceLoaded": False}


if __name__ == "__main__":
    uvicorn.run(app, host=HOST, port=PORT, log_level="warning")
