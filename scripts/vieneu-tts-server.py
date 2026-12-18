#!/usr/bin/env python3
"""
WordNest Local VieNeu-TTS Studio Server (pnnbao97/VieNeu-TTS v3 Turbo · 48kHz · ONNX CPU)
- Zero PyTorch required (runs torch-free via ONNX Runtime INT8 on CPU)
- Native bilingual Vietnamese + English code-switching in ONE unified human voice
- Supports all 25 built-in VieNeu-TTS preset voices + instant 3-8s custom voice reference
- Binds strictly to 127.0.0.1:41939 for local WordNest use

Usage:
  /home/nguyendat/.wordnest-vieneu-venv/bin/python scripts/vieneu-tts-server.py
"""

import io
import os
import tempfile
import threading
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

import numpy as np
import soundfile as sf
import uvicorn
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel

HOST = os.environ.get("WORDNEST_VIENEU_HOST", "127.0.0.1")
PORT = int(os.environ.get("WORDNEST_VIENEU_PORT", "41939"))
MODE = os.environ.get("WORDNEST_VIENEU_MODE", "v3turbo")
PRECISION = os.environ.get("WORDNEST_VIENEU_PRECISION", "int8")
DEFAULT_VOICE = os.environ.get("WORDNEST_VIENEU_VOICE", "Adam")

app = FastAPI(title="WordNest VieNeu-TTS Local Server", version="1.0.0")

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


@app.on_event("startup")
def _startup_warm_model() -> None:
    # Preload ONNX model at startup so first utterance is instant
    _ensure_model_loaded()


@app.get("/health")
def health() -> Dict[str, Any]:
    _ensure_model_loaded()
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


def _render_wav_bytes(text: str, voice_name: Optional[str]) -> bytes:
    cleaned = " ".join(text.split()).strip()
    if not cleaned:
        raise HTTPException(status_code=400, detail="Text is empty")
    if len(cleaned) > 700:
        cleaned = cleaned[:700]

    tts = _ensure_model_loaded()
    with _tts_lock:
        voice_obj = _resolve_voice(voice_name)
        audio = tts.infer(cleaned, voice=voice_obj)

    arr = np.asarray(audio, dtype=np.float32)
    if arr.size == 0:
        raise HTTPException(status_code=500, detail="Empty audio output")

    buf = io.BytesIO()
    sf.write(buf, arr, _sample_rate, format="WAV", subtype="PCM_16")
    return buf.getvalue()


@app.post("/synthesize")
def synthesize(req: SynthesizeRequest) -> Response:
    t0 = time.time()
    wav_bytes = _render_wav_bytes(req.text, req.voice)
    ms = int((time.time() - t0) * 1000)
    return Response(
        content=wav_bytes,
        media_type="audio/wav",
        headers={
            "X-TTS-Engine": f"vieneu-{MODE}-{PRECISION}",
            "X-TTS-Voice": (req.voice or DEFAULT_VOICE).encode("ascii", "ignore").decode() or "preset",
            "X-TTS-Latency-Ms": str(ms),
        },
    )


@app.post("/v1/audio/speech")
def openai_speech(req: OpenAiSpeechRequest) -> Response:
    wav_bytes = _render_wav_bytes(req.input, req.voice)
    return Response(content=wav_bytes, media_type="audio/wav")


@app.post("/custom-voice")
async def upload_custom_voice(file: UploadFile = File(...)) -> JSONResponse:
    global _custom_ref_voice, _custom_ref_name
    raw = await file.read()
    if not raw or len(raw) > 15 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Audio mẫu phải từ 1KB đến 15MB (WAV/MP3/FLAC/OGG).")

    suffix = Path(file.filename or "ref.wav").suffix.lower()
    if suffix not in (".wav", ".mp3", ".flac", ".ogg", ".m4a"):
        suffix = ".wav"

    tts = _ensure_model_loaded()
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(raw)
            tmp_path = tmp.name
        with _tts_lock:
            speaker_emb, ref_codes = tts.encode_reference(tmp_path)
            _custom_ref_voice = {
                "speaker_emb": speaker_emb,
                "codes": ref_codes,
            }
            _custom_ref_name = (file.filename or "Giọng mẫu").strip()[:80]
        return JSONResponse(
            {
                "ok": True,
                "customVoiceLoaded": True,
                "customVoiceName": _custom_ref_name,
            }
        )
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
