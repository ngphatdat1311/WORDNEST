#!/usr/bin/env python3
"""
WordNest Antigravity Local Tutor Bridge (Read-Only Safe Sidecar)
================================================================
Connects WordNest Exam Studio directly to the local Google Antigravity SDK
on an ephemeral 127.0.0.1 port with fail-closed token, nonce & exact-origin protection.

Usage:
  WORDNEST_BRIDGE_TOKEN=<hex> WORDNEST_BRIDGE_ALLOWED_ORIGIN=http://127.0.0.1:3210 \
    python3 scripts/antigravity-tutor-bridge.py --port <ephemeral_port>
"""

import argparse
import asyncio
import hashlib
import hmac
import json
import os
import signal
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

try:
    from google.antigravity import Agent, LocalAgentConfig
except ImportError:
    Agent = None
    LocalAgentConfig = None

BRIDGE_TOKEN = os.environ.get("WORDNEST_BRIDGE_TOKEN", "").strip()
BRIDGE_NONCE = os.environ.get("WORDNEST_BRIDGE_NONCE", "").strip()
ALLOWED_ORIGIN = os.environ.get("WORDNEST_BRIDGE_ALLOWED_ORIGIN", "").strip().rstrip("/").lower()
MAX_PAYLOAD_BYTES = 262_144  # 256 KB
DEFAULT_REQUEST_TIMEOUT_SEC = 22.0


async def ask_antigravity(system_prompt: str, user_prompt: str) -> str:
    if Agent is None or LocalAgentConfig is None:
        raise RuntimeError(
            "google-antigravity SDK is not installed."
        )
    # Strictly read-only agent configuration (no write/command capabilities granted)
    config = LocalAgentConfig(system_instructions=system_prompt)
    chunks = []
    async with Agent(config) as agent:
        response = await agent.chat(user_prompt)
        async for token in response:
            chunks.append(str(token))
    return "".join(chunks)


class SafeThreadingHTTPServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = False


class TutorBridgeHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        # Quiet stdout logging so Electron pipe never stalls
        return

    def _get_allowed_cors_origin(self):
        origin = (self.headers.get("Origin") or "").strip().rstrip("/")
        if not origin:
            return None
        if ALLOWED_ORIGIN and hmac.compare_digest(origin.lower(), ALLOWED_ORIGIN):
            return origin
        return None

    def _send_json(self, status: int, payload: dict):
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("X-Content-Type-Options", "nosniff")
        cors_origin = self._get_allowed_cors_origin()
        if cors_origin:
            self.send_header("Access-Control-Allow-Origin", cors_origin)
            self.send_header("Vary", "Origin")
        self.end_headers()
        self.wfile.write(data)

    def _is_loopback_host(self) -> bool:
        host = (self.headers.get("Host") or "").strip().lower()
        hostname = host.split(":")[0]
        return hostname in ("127.0.0.1", "localhost", "[::1]")

    def _is_origin_allowed(self) -> bool:
        # Block cross-site browser CSRF requests; server-to-server calls omit Origin.
        # When Origin is present, strictly require exact match with WORDNEST_BRIDGE_ALLOWED_ORIGIN.
        origin = (self.headers.get("Origin") or "").strip().rstrip("/").lower()
        if not origin:
            return True
        if not ALLOWED_ORIGIN:
            return False
        return hmac.compare_digest(origin, ALLOWED_ORIGIN)

    def _is_authorized(self) -> bool:
        # Fail-closed: never accept any request if BRIDGE_TOKEN is missing or empty.
        if not BRIDGE_TOKEN:
            return False
        provided = (self.headers.get("X-WordNest-Token") or "").strip()
        return bool(provided) and hmac.compare_digest(provided, BRIDGE_TOKEN)

    def do_OPTIONS(self):
        if not self._is_loopback_host() or not self._is_origin_allowed():
            self._send_json(403, {"ok": False, "error": "Forbidden host or origin"})
            return
        self.send_response(204)
        cors_origin = self._get_allowed_cors_origin()
        if cors_origin:
            self.send_header("Access-Control-Allow-Origin", cors_origin)
            self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-WordNest-Token")
        self.end_headers()

    def do_GET(self):
        if not self._is_loopback_host() or not self._is_origin_allowed():
            self._send_json(403, {"ok": False, "error": "Forbidden host or origin"})
            return

        if self.path == "/health":
            challenge = (self.headers.get("X-WordNest-Challenge") or "").strip()
            authorized = self._is_authorized()
            if not authorized and not challenge:
                self._send_json(401, {"ok": False, "error": "Unauthorized"})
                return
            if not BRIDGE_TOKEN:
                self._send_json(503, {"ok": False, "error": "Bridge token not configured"})
                return
            payload = {
                "ok": True,
                "service": "wordnest-antigravity-tutor-bridge",
                "sdkAvailable": Agent is not None,
                "tokenProtected": True,
            }
            if challenge:
                msg = f"{BRIDGE_NONCE}:{challenge}".encode("utf-8")
                payload["proof"] = hmac.new(
                    BRIDGE_TOKEN.encode("utf-8"), msg, hashlib.sha256
                ).hexdigest()
            self._send_json(200, payload)
            return
        if not self._is_authorized():
            self._send_json(401, {"ok": False, "error": "Unauthorized"})
            return
        self._send_json(404, {"ok": False, "error": "Not found"})

    def do_POST(self):
        if not self._is_loopback_host() or not self._is_origin_allowed():
            self._send_json(403, {"ok": False, "error": "Forbidden host or origin"})
            return

        if not self._is_authorized():
            self._send_json(401, {"ok": False, "error": "Unauthorized"})
            return

        if self.path != "/ask":
            self._send_json(404, {"ok": False, "error": "Not found"})
            return

        content_type = (self.headers.get("Content-Type") or "").lower()
        if "application/json" not in content_type:
            self._send_json(415, {"ok": False, "error": "Content-Type must be application/json"})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
        except (TypeError, ValueError):
            self._send_json(400, {"ok": False, "error": "Invalid Content-Length"})
            return

        if length <= 0 or length > MAX_PAYLOAD_BYTES:
            self._send_json(413, {"ok": False, "error": "Payload out of bounds"})
            return

        try:
            raw = self.rfile.read(length).decode("utf-8")
            body = json.loads(raw)
            system_prompt = str(body.get("systemPrompt", ""))
            user_prompt = str(body.get("userPrompt", ""))
            speed_profile = str(body.get("speedProfile", "fast"))
            if not user_prompt.strip():
                self._send_json(400, {"ok": False, "error": "Missing userPrompt"})
                return
            timeout_sec = 20.0 if speed_profile == "deep" else 10.0
            reply = asyncio.run(
                asyncio.wait_for(
                    ask_antigravity(system_prompt, user_prompt),
                    timeout=min(timeout_sec, DEFAULT_REQUEST_TIMEOUT_SEC),
                )
            )
            self._send_json(200, {"ok": True, "text": reply})
        except asyncio.TimeoutError:
            self._send_json(504, {"ok": False, "error": "Antigravity bridge request timed out"})
        except Exception as exc:
            self._send_json(500, {"ok": False, "error": str(exc)})


def main():
    if not BRIDGE_TOKEN:
        print(
            "[WordNest Tutor Bridge] ERROR: WORDNEST_BRIDGE_TOKEN is required (fail-closed).",
            file=sys.stderr,
        )
        sys.exit(2)

    default_port_raw = os.environ.get("PORT", "0").strip()
    try:
        default_port = int(default_port_raw) if default_port_raw else 0
    except ValueError:
        print(
            "[WordNest Tutor Bridge] ERROR: Invalid PORT environment variable.",
            file=sys.stderr,
        )
        sys.exit(2)

    parser = argparse.ArgumentParser(description="WordNest Antigravity Local Tutor Bridge")
    parser.add_argument("--port", type=int, default=default_port)
    args = parser.parse_args()

    if args.port < 0 or args.port > 65535:
        print(
            "[WordNest Tutor Bridge] ERROR: Port must be between 0 and 65535.",
            file=sys.stderr,
        )
        sys.exit(2)

    if Agent is None:
        print(
            "[WordNest Tutor Bridge] ERROR: google-antigravity SDK is not installed.",
            file=sys.stderr,
        )
        sys.exit(1)

    server = SafeThreadingHTTPServer(("127.0.0.1", args.port), TutorBridgeHandler)
    bound_port = server.server_address[1]

    def _handle_sigterm(_signum, _frame):
        threading.Thread(target=server.shutdown, daemon=True).start()

    try:
        signal.signal(signal.SIGTERM, _handle_sigterm)
    except (ValueError, OSError):
        pass

    print(f"[WordNest Tutor Bridge] Listening on http://127.0.0.1:{bound_port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
