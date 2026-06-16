"""Generate Zhaneko app icon assets from the mascot source image."""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageEnhance, ImageOps

ROOT = Path(__file__).resolve().parents[1]
IMAGES = ROOT / "assets" / "images"
SOURCE = IMAGES / "zhaneko-mascot.png"
BLACK = (0, 0, 0, 255)


def crop_square(image: Image.Image) -> Image.Image:
    width, height = image.size
    side = min(width, height)
    left = (width - side) // 2
    top = (height - side) // 2
    return image.crop((left, top, left + side, top + side))


def scale_pixel_art(image: Image.Image, size: int) -> Image.Image:
    return image.resize((size, size), Image.Resampling.NEAREST)


def fit_in_safe_zone(image: Image.Image, canvas_size: int, safe_ratio: float = 0.82) -> Image.Image:
    safe_size = int(canvas_size * safe_ratio)
    fitted = scale_pixel_art(image, safe_size)
    canvas = Image.new("RGBA", (canvas_size, canvas_size), BLACK)
    offset = (canvas_size - safe_size) // 2
    canvas.paste(fitted, (offset, offset), fitted if fitted.mode == "RGBA" else None)
    return canvas.convert("RGB")


def make_monochrome(image: Image.Image, size: int) -> Image.Image:
    rgba = image.convert("RGBA")
    gray = ImageOps.grayscale(rgba).convert("RGBA")
    alpha = rgba.split()[3]
    gray.putalpha(alpha)
    enhanced = ImageEnhance.Contrast(gray).enhance(2.4)
    return scale_pixel_art(enhanced.convert("RGB"), size)


def main() -> None:
    if not SOURCE.exists():
        raise SystemExit(f"Missing source image: {SOURCE}")

    source = crop_square(Image.open(SOURCE).convert("RGBA"))

    scale_pixel_art(source, 1024).convert("RGB").save(IMAGES / "icon.png", optimize=True)
    scale_pixel_art(source, 1024).convert("RGB").save(IMAGES / "ios-icon.png", optimize=True)
    scale_pixel_art(source, 512).convert("RGB").save(IMAGES / "google-play-icon.png", optimize=True)

    Image.new("RGB", (1024, 1024), (0, 0, 0)).save(
        IMAGES / "android-icon-background.png", optimize=True
    )
    fit_in_safe_zone(source, 1024).save(IMAGES / "android-icon-foreground.png", optimize=True)
    make_monochrome(source, 1024).save(IMAGES / "android-icon-monochrome.png", optimize=True)

    print("Generated:")
    for name in (
        "icon.png",
        "ios-icon.png",
        "google-play-icon.png",
        "android-icon-background.png",
        "android-icon-foreground.png",
        "android-icon-monochrome.png",
    ):
        path = IMAGES / name
        print(f"  {path} ({path.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
