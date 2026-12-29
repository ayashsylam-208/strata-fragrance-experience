"""Audit the three masters and write only verified Asset Lab files under web/."""

import hashlib
import json
from io import BytesIO
from pathlib import Path

from PIL import Image, features

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
OUTPUT = WEB / "public" / "assets"
EDITIONS = {"001": "Amber Veil", "002": "Mineral Mist", "003": "Obsidian Bloom"}


def file_info(filename, data):
    return {
        "url": f"/assets/{filename}",
        "bytes": len(data),
        "sha256": hashlib.sha256(data).hexdigest(),
    }


def prepare(edition, name):
    slug = name.lower().replace(" ", "-")
    source = ROOT / "assets" / "source" / slug / "bottle-front.png"
    png = source.read_bytes()
    image = Image.open(BytesIO(png))
    if image.format != "PNG" or image.mode != "RGBA":
        raise ValueError(f"{source} must be an RGBA PNG")

    alpha = image.getchannel("A")
    counts = alpha.histogram()
    if not counts[0] or not counts[255]:
        raise ValueError(f"Unexpected alpha range in {source}")

    buffer = BytesIO()
    # exact keeps RGB data even under fully transparent pixels.
    image.save(buffer, "WEBP", lossless=True, exact=True, method=4, quality=92)
    webp = buffer.getvalue()
    decoded = Image.open(BytesIO(webp))
    if (decoded.mode != image.mode or decoded.size != image.size
            or decoded.tobytes() != image.tobytes() or len(webp) >= len(png)):
        raise ValueError(f"WebP must be smaller and pixel-identical for {source}")

    (OUTPUT / f"{slug}.png").write_bytes(png)
    (OUTPUT / f"{slug}.webp").write_bytes(webp)
    return {
        "id": edition,
        "name": name,
        "source": source.relative_to(ROOT).as_posix(),
        "width": image.width,
        "height": image.height,
        "mode": image.mode,
        "alpha": {
            "range": alpha.getextrema(),
            "transparentPixels": counts[0],
            "partialPixels": sum(counts[1:255]),
            "opaquePixels": counts[255],
            "boundsNonzero": alpha.getbbox(),
            "boundsAtLeast128": alpha.point(lambda a: 255 if a >= 128 else 0).getbbox(),
        },
        "png": file_info(f"{slug}.png", png),
        "webp": {
            **file_info(f"{slug}.webp", webp),
            "lossless": True,
            "rgbaIdentical": True,
            "savingsPercent": round(100 * (1 - len(webp) / len(png)), 2),
        },
    }


if __name__ == "__main__":
    if not features.check("webp"):
        raise SystemExit("Pillow with WebP support is required to regenerate the lab assets.")
    OUTPUT.mkdir(parents=True, exist_ok=True)
    manifest = {
        "boundsConvention": "[left, top, right, bottom) in pixels, origin top left",
        "editions": [prepare(key, name) for key, name in EDITIONS.items()],
    }
    (WEB / "assets-manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Verified and prepared {len(EDITIONS)} editions in {OUTPUT}")
