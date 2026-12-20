"""Build side-by-side comparison sheets and difference maps for the 9 mockup screens.

Inputs:
  docs/design-reconstruction/references/pdf-mockups/*.png  (1600x1000 reference)
  docs/design-reconstruction/actual/0X-*.png               (1600x1000 implementation capture)
Outputs:
  docs/design-reconstruction/comparisons/*-side-by-side.png
  docs/design-reconstruction/diffs/*-diff.png
  docs/design-reconstruction/tools/comparison-metrics.json
"""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageOps, ImageStat

ROOT = Path(__file__).resolve().parents[1]
REF = ROOT / "references" / "pdf-mockups"
ACT = ROOT / "actual"
CMP = ROOT / "comparisons"
DIFF = ROOT / "diffs"
CMP.mkdir(exist_ok=True)
DIFF.mkdir(exist_ok=True)

SCREENS = [
    ("01-sign-in", "Sign in"),
    ("02-overview", "Overview"),
    ("03-route-registry", "Route registry"),
    ("04-route-details", "Route details"),
    ("05-route-form", "Route form"),
    ("06-analytics-overview", "Analytics overview"),
    ("07-usage-explorer", "Usage explorer"),
    ("08-request-details", "Request details"),
    ("09-services", "Services"),
]

try:
    FONT = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 18)
    SMALL = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 14)
except OSError:
    FONT = ImageFont.load_default()
    SMALL = FONT

BG = (244, 246, 251)
INK = (24, 36, 59)
MUTED = (107, 120, 144)
BORDER = (227, 232, 241)
PRIMARY = (101, 88, 232)


def label_bar(width: int, height: int, left: str, right: str) -> Image.Image:
    bar = Image.new("RGB", (width, height), BG)
    draw = ImageDraw.Draw(bar)
    draw.text((16, (height - 18) // 2 - 1), left, fill=INK, font=FONT)
    bbox = draw.textbbox((0, 0), right, font=FONT)
    draw.text((width - (bbox[2] - bbox[0]) - 16, (height - 18) // 2 - 1), right, fill=MUTED, font=FONT)
    draw.line([(0, height - 1), (width, height - 1)], fill=BORDER)
    return bar


def side_by_side(name: str, title: str) -> None:
    ref = Image.open(REF / f"{name}.png").convert("RGB")
    act = Image.open(ACT / f"{name}.png").convert("RGB")
    if act.size != ref.size:
        act = act.resize(ref.size, Image.Resampling.LANCZOS)
    panel_w, panel_h = 800, 500
    pad = 16
    header_h = 44
    width = panel_w * 2 + pad * 3
    height = header_h + panel_h + pad * 2 + 26
    sheet = Image.new("RGB", (width, height), BG)
    sheet.paste(label_bar(width, header_h, f"{name} - {title}", "1600x1000 reference  |  implementation"), (0, 0))
    x1 = pad
    x2 = pad * 2 + panel_w
    y = header_h + pad
    sheet.paste(ref.resize((panel_w, panel_h), Image.Resampling.LANCZOS), (x1, y))
    sheet.paste(act.resize((panel_w, panel_h), Image.Resampling.LANCZOS), (x2, y))
    draw = ImageDraw.Draw(sheet)
    draw.rectangle([x1 - 1, y - 1, x1 + panel_w, y + panel_h], outline=BORDER)
    draw.rectangle([x2 - 1, y - 1, x2 + panel_w, y + panel_h], outline=BORDER)
    draw.text((x1 + 2, y + panel_h + 5), "Reference mockup (PDF page)", fill=MUTED, font=SMALL)
    draw.text((x2 + 2, y + panel_h + 5), "Actual implementation (mocked backend data)", fill=MUTED, font=SMALL)
    sheet.save(CMP / f"{name}-side-by-side.png")


def diff_image(name: str) -> dict:
    ref = Image.open(REF / f"{name}.png").convert("RGB")
    act = Image.open(ACT / f"{name}.png").convert("RGB")
    if act.size != ref.size:
        act = act.resize(ref.size, Image.Resampling.LANCZOS)
    diff = ImageChops.difference(ref, act)
    stat = ImageStat.Stat(diff)
    mean_abs = sum(stat.mean) / 3
    # Normalized luminance distance per pixel for a changed-area metric
    diff_l = ImageOps.grayscale(diff)
    hist = diff_l.histogram()
    total = sum(hist)
    # Pixels with a noticeable luminance delta (>24/255) count as differing.
    changed = sum(hist[24:])
    # Amplified grayscale difference for readability
    amp = diff_l.point(lambda v: min(255, v * 5))
    heat = ImageOps.colorize(amp, black=(255, 255, 255), mid=(255, 196, 87), white=(215, 91, 100)).convert("RGB")
    canvas = Image.new("RGB", (1600, 1000 + 52), BG)
    canvas.paste(heat, (0, 52))
    draw = ImageDraw.Draw(canvas)
    draw.rectangle([0, 0, 1600, 52], fill=BG)
    draw.text((16, 15), f"{name} - amplified absolute pixel difference (x5)", fill=INK, font=FONT)
    summary = (
        f"mean abs delta {mean_abs:.2f}/255 | differing pixels >24: {changed / total * 100:.1f}%"
    )
    bbox = draw.textbbox((0, 0), summary, font=SMALL)
    draw.text((1600 - (bbox[2] - bbox[0]) - 16, 20), summary, fill=MUTED, font=SMALL)
    draw.line([(0, 51), (1600, 51)], fill=BORDER)
    canvas.save(DIFF / f"{name}-diff.png")
    return {
        "referenceSize": list(ref.size),
        "actualSize": list(Image.open(ACT / f"{name}.png").size),
        "meanAbsoluteDelta": round(mean_abs, 3),
        "differingPixelPercentOver24": round(changed / total * 100, 2),
    }


def main() -> None:
    metrics = {}
    for name, title in SCREENS:
        side_by_side(name, title)
        metrics[name] = diff_image(name)
    import json

    (ROOT / "tools" / "comparison-metrics.json").write_text(
        json.dumps(metrics, indent=2), encoding="utf-8"
    )
    for name, m in metrics.items():
        print(name, m["meanAbsoluteDelta"], m["differingPixelPercentOver24"])


if __name__ == "__main__":
    main()
