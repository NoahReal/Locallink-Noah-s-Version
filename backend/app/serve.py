"""Production launcher: `python -m app.serve` (from /backend).

Reads the port from $PORT in Python instead of relying on shell expansion, so it works whether the
platform runs the start command through a shell or not (Railway runs Dockerfile commands without one).
"""
import os

import uvicorn


def main() -> None:
    raw = os.getenv("PORT", "8000").strip()
    port = int(raw) if raw.isdigit() else 8000
    uvicorn.run("app.main:app", host="0.0.0.0", port=port, proxy_headers=True, forwarded_allow_ips="*")


if __name__ == "__main__":
    main()
