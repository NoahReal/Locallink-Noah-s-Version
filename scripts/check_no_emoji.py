"""Fail if any emoji (pictographic symbol) appears in app source. Usage: python scripts/check_no_emoji.py [--fix PATH]

Allowed: ordinary typography such as - – — · → ≈ ≤ ° © (these are not pictographs).
"""
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCAN = [ROOT / "backend" / "app", ROOT / "frontend" / "src", ROOT / "frontend" / "index.html"]
EXTS = {".py", ".js", ".jsx", ".css", ".html", ".json"}


def is_emoji(c: str) -> bool:
    o = ord(c)
    if o in (0xFE0F, 0x200D) or 0x1F1E6 <= o <= 0x1F1FF:  # variation selector, ZWJ, flags
        return True
    return o >= 0x2190 and unicodedata.category(c) == "So"


def files():
    for base in SCAN:
        if base.is_file():
            yield base
        else:
            yield from (p for p in base.rglob("*") if p.suffix in EXTS and "node_modules" not in p.parts)


def main() -> int:
    if len(sys.argv) == 3 and sys.argv[1] == "--fix":
        p = Path(sys.argv[2])
        p.write_text("".join(c for c in p.read_text(encoding="utf-8") if not is_emoji(c)), encoding="utf-8")
        return 0
    bad = 0
    for f in files():
        for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            hits = [c for c in line if is_emoji(c)]
            if hits:
                bad += 1
                print(f"{f.relative_to(ROOT)}:{n}: {''.join(hits)}  {line.strip()[:90]}")
    print("no emoji found" if not bad else f"{bad} line(s) with emoji")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
