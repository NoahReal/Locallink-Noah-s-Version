"""Central settings. Change APP_NAME here (and in frontend/src/config.js) once the name is final."""
import os
import secrets
from pathlib import Path

APP_NAME = os.getenv("APP_NAME", "Family Table")
BASE_DIR = Path(__file__).resolve().parent.parent
DB_PATH = Path(os.getenv("DB_PATH", BASE_DIR / "demo.db"))


def _local_secret() -> str:
    """Without JWT_SECRET, keep a random secret in a private file next to the database, so restarting the
    server doesn't sign everyone out. Never a secret written in the public repo."""
    path = DB_PATH.parent / ".jwt_secret"
    try:
        if path.exists():
            value = path.read_text().strip()
            if len(value) >= 32:
                return value
        value = secrets.token_urlsafe(48)
        path.write_text(value)
        path.chmod(0o600)
        return value
    except OSError:
        return secrets.token_urlsafe(48)


JWT_SECRET = os.getenv("JWT_SECRET") or _local_secret()
JWT_SECRET_FROM_ENV = bool(os.getenv("JWT_SECRET"))
JWT_TTL_HOURS = 12
COOKIE_NAME = "ft_session"
# Set COOKIE_SECURE=1 in production (HTTPS) so the session cookie is never sent over plain HTTP.
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "0") == "1"
# Public demo hygiene: if set, rebuild the synthetic database every N hours (0 = never).
DEMO_RESET_HOURS = float(os.getenv("DEMO_RESET_HOURS", "0"))

# AI summary (optional). Uses ANTHROPIC_API_KEY (or another SDK-supported credential) if present.
AI_MODEL = os.getenv("AI_MODEL", "claude-opus-5-5")
AI_ENABLED = os.getenv("AI_SUMMARY", "on").lower() != "off"

# Privacy: hide any aggregate stat backed by fewer households than this.
K_ANON_MIN = 10

# Guest sessions (one-click demo accounts)
GUEST_MAX_PER_IP_PER_HOUR = int(os.getenv("GUEST_MAX_PER_IP_PER_HOUR", "60"))
GUEST_TTL_HOURS = float(os.getenv("GUEST_TTL_HOURS", "24"))
