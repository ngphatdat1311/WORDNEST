#!/usr/bin/env python3
"""
WordNest Antigravity Local Tutor Bridge (Read-Only Safe Sidecar)
================================================================
Connects WordNest Exam Studio directly to the local Google Antigravity SDK
(`pip install google-antigravity`) on 127.0.0.1:41938.

Usage:
  pip install google-antigravity
  python3 scripts/antigravity-tutor-bridge.py --port 41938
"""

import argparse
import asyncio
import json
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

try:
    from google.antigravity import Agent, LocalAgentConfig
except ImportError:
    Agent = None
    LocalAgentConfig = None


async def ask_antigravity(system_prompt: str, user_prompt: str) -> str:
    if Agent is None or LocalAgentConfig is None:
        raise RuntimeError(
            "google-antigravity SDK is not installed. Run: pip install google-antigravity"
        )
    # Strictly read-only agent configuration (no write/command capabilities granted)
    config = LocalAgentConfig(system_instructions=system_prompt)
    chunks = []
    async with Agent(config) as agent:
        response = await agent.chat(user_prompt)
        async for token in response:
            chunks.append(str(token))
    return "".join(chunks)


class TutorBridgeHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        # Quiet stdout logging so Electron pipe never stalls
        return

    def _send_json(self, status: int, payload: dict):
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path == "/health":
            self._send_json(
                200,
                {
                    "ok": True,
                    "service": "wordnest-antigravity-tutor-bridge",
                    "sdkAvailable": Agent is not None,
                },
            )
            return
        self._send_json(404, {"ok": False, "error": "Not found"})

    def do_POST(self):
        if self.path != "/ask":
            self._send_json(404, {"ok": False, "error": "Not found"})
            return

        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0 or length > 65536:
            self._send_json(413, {"ok": False, "error": "Payload out of bounds"})
            return

        try:
            raw = self.rfile.read(length).decode("utf-8")
            body = json.loads(raw)
            system_prompt = str(body.get("systemPrompt", ""))
            user_prompt = str(body.get("userPrompt", ""))
            if not user_prompt.strip():
                self._send_json(400, {"ok": False, "error": "Missing userPrompt"})
                return
            reply = asyncio.run(ask_antigravity(system_prompt, user_prompt))
            self._send_json(200, {"ok": True, "text": reply})
        except Exception as exc:
            self._send_json(500, {"ok": False, "error": str(exc)})


def main():
    parser = argparse.ArgumentParser(description="WordNest Antigravity Local Tutor Bridge")
    parser.add_argument("--port", type=int, default=41938)
    args = parser.parse_args()

    if Agent is None:
        print(
            "[WordNest Tutor Bridge] ERROR: google-antigravity is not installed.\n"
            "Install with: pip install google-antigravity",
            file=sys.stderr,
        )
        sys.exit(1)

    server = ThreadingHTTPServer(("127.0.0.1", args.port), TutorBridgeHandler)
    print(f"[WordNest Tutor Bridge] Listening on http://127.0.0.1:{args.port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
