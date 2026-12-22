#!/usr/bin/env python3
"""
WordNest Antigravity Local Tutor Bridge (Read-Only Safe Sidecar)
================================================================
Connects WordNest Exam Studio directly to the local Google Antigravity SDK
on 127.0.0.1:41938 with loopback Host/Origin/Token protection.

Usage:
  python3 scripts/antigravity-tutor-bridge.py --port 41938
"""

import argparse
import asyncio
import hmac
import json
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

try:
    from google.antigravity import Agent, LocalAgentConfig
except ImportError:
    Agent = None
    LocalAgentConfig = None

BRIDGE_TOKEN = os.environ.get("WORDNEST_BRIDGE_TOKEN", "").strip()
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
    allow_reuse_address = True


class TutorBridgeHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        # Quiet stdout logging so Electron pipe never stalls
        return

    def _send_json(self, status: int, payload: dict):
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(data)

    def _is_loopback_host(self) -> bool:
        host = (self.headers.get("Host") or "").strip().lower()
        hostname = host.split(":")[0]
        return hostname in ("127.0.0.1", "localhost", "[::1]")

    def _is_origin_allowed(self) -> bool:
        # Block cross-site browser CSRF requests; server-to-server calls omit Origin
        origin = (self.headers.get("Origin") or "").strip().lower()
        if not origin:
            return True
        return (
            origin.startswith("http://127.0.0.1:")
            or origin.startswith("http://localhost:")
            or origin in ("http://127.0.0.1", "http://localhost")
        )

    def _is_authorized(self) -> bool:
        if not BRIDGE_TOKEN:
            return True
        provided = (self.headers.get("X-WordNest-Token") or "").strip()
        return bool(provided) and hmac.compare_digest(provided, BRIDGE_TOKEN)

    def do_GET(self):
        if not self._is_loopback_host() or not self._is_origin_allowed():
            self._send_json(403, {"ok": False, "error": "Forbidden host or origin"})
            return

        if self.path == "/health":
            self._send_json(
                200,
                {
                    "ok": True,
                    "service": "wordnest-antigravity-tutor-bridge",
                    "sdkAvailable": Agent is not None,
                    "tokenProtected": bool(BRIDGE_TOKEN),
                },
            )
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
    parser = argparse.ArgumentParser(description="WordNest Antigravity Local Tutor Bridge")
    parser.add_argument("--port", type=int, default=41938)
    args = parser.parse_args()

    if Agent is None:
        print(
            "[WordNest Tutor Bridge] ERROR: google-antigravity SDK is not installed.",
            file=sys.stderr,
        )
        sys.exit(1)

    server = SafeThreadingHTTPServer(("127.0.0.1", args.port), TutorBridgeHandler)
    print(f"[WordNest Tutor Bridge] Listening on http://127.0.0.1:{args.port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
