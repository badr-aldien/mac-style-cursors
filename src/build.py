"""Builds the cursor files, cursors.png and MouseCursorSetup.exe.

Needs Pillow and Microsoft Edge. Usage: py src/build.py
"""
import base64
import html
import io
import json
import re
import struct
import subprocess
import tempfile
from pathlib import Path

from PIL import Image

SRC = Path(__file__).resolve().parent
ROOT = SRC.parent
CURSORS = ROOT / "Cursors"
EXE = ROOT / "MouseCursorSetup.exe"

CSC = r"C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

SIZES = [32, 48, 64, 96, 128]
ANIMATED_SIZES = [32, 48, 64, 96]
FRAMES = 30
FRAME_TICKS = 2  # 1/60 s each

ANIMATED = {"busy", "working"}

# name: (label in cursors.png, hotspot on the 32x32 grid)
CURSOR_INFO = {
    "normal": ("Normal", (4.34, 2.67)),
    "hand": ("Link", (12, 3)),
    "text": ("Text", (16, 16)),
    "busy": ("Busy, spins", (16, 16)),
    "working": ("Working, spins", (4.34, 2.67)),
    "help": ("Help", (4.34, 2.67)),
    "no": ("Not allowed", (16, 16)),
    "move": ("Move", (16, 16)),
    "sides": ("Resize, sides", (16, 16)),
    "updown": ("Resize, up and down", (16, 16)),
    "corner1": ("Resize, corner 1", (16, 16)),
    "corner2": ("Resize, corner 2", (16, 16)),
    "precise": ("Precise", (16, 16)),
    "pen": ("Pen", (3, 3)),
    "up": ("Up arrow", (16, 5.67)),
    "location": ("Location", (6.67, 3)),
    "person": ("Person", (6.67, 3)),
}

PREVIEW_CSS = """
* { box-sizing: border-box }
body {
  margin: 0; padding: 12px; background: #fff; color: #15171c; font: 14px Segoe UI;
  display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px;
}
div {
  border-radius: 8px; overflow: hidden; background: #d9dfe8; text-align: center;
  display: grid; grid-template-columns: 1fr 1fr;
}
p { grid-column: 1/3; margin: 8px 0 }
span { padding: 4px 0 6px }
span + span { background: #16181d }
"""

BANNER_CSS = """
body {
  margin: 0; height: 100vh; background: #e6eaf1;
  display: grid; grid-template-columns: repeat(9, 1fr);
  align-items: center; justify-items: center;
}
img { display: block }
"""


def run_edge(script, *options):
    """Run script after draw.js in headless Edge and return its stdout."""
    draw_js = (SRC / "draw.js").read_text(encoding="utf-8")
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        page = Path(tmp) / "page.html"
        page.write_text(
            f"<!DOCTYPE html><meta charset=utf-8><body><script>{draw_js}\n{script}</script>",
            encoding="utf-8",
        )
        command = [
            EDGE,
            "--headless",
            "--disable-gpu",
            "--hide-scrollbars",
            f"--user-data-dir={tmp}/edge",
            "--virtual-time-budget=10000",
            "--timeout=60000",
            *options,
            page.as_uri(),
        ]
        result = subprocess.run(command, capture_output=True, text=True, encoding="utf-8", timeout=100)
        return result.stdout


def decode_png(data):
    return Image.open(io.BytesIO(base64.b64decode(data))).convert("RGBA")


def render(jobs):
    """Draw every (name, size, frame) in jobs and return them as a dict of images."""
    script = f"""
        const lines = {json.dumps(jobs)}.map(([name, size, frame]) =>
            [name, size, frame, draw(name, size, frame * {360 / FRAMES})].join(' '));
        document.body.innerHTML = '<pre id=out></pre>';
        out.textContent = lines.join('\\n');
    """
    dom = run_edge(script, "--dump-dom")
    output = html.unescape(re.search(r'<pre id="out">(.*?)</pre>', dom, re.S)[1])

    images = {}
    for line in output.splitlines():
        name, size, frame, data = line.split(" ")
        images[name, int(size), int(frame)] = decode_png(data)
    if len(images) != len(jobs):
        raise SystemExit(f"Edge drew {len(images)} of {len(jobs)} images")
    return images


def screenshot(path, width, height, css, cell):
    """Save a page with one cell per cursor. cell is a JS template using name and label."""
    labels = [(name, label) for name, (label, _) in CURSOR_INFO.items()]
    script = f"""
        const img = (name, size) =>
            `<img src="data:image/png;base64,${{draw(name, size * 2)}}" width=${{size}} height=${{size}}>`;
        document.head.innerHTML += `<style>{css}</style>`;
        document.body.innerHTML = {json.dumps(labels)}.map(([name, label]) => `{cell}`).join('');
    """
    path.unlink(missing_ok=True)
    run_edge(
        script,
        "--force-device-scale-factor=2",
        f"--window-size={width},{height}",
        f"--screenshot={path}",
    )
    if not path.exists():
        raise SystemExit(f"Edge did not save {path.name}")


def save_icon(path):
    """Save the normal arrow, cropped and centred, as an .ico."""
    arrow = render([("normal", 1024, 0)])["normal", 1024, 0]
    # Crop to the arrow itself, ignoring the faint end of the shadow.
    visible = arrow.getchannel("A").point(lambda a: 255 if a > 8 else 0)
    arrow = arrow.crop(visible.getbbox())

    side = max(arrow.size)
    icon = Image.new("RGBA", (side, side))
    icon.paste(arrow, ((side - arrow.width) // 2, (side - arrow.height) // 2))
    icon.save(path, sizes=[(s, s) for s in (16, 20, 24, 32, 40, 48, 64, 128, 256)])


def cursor_image(image):
    """Encode one image as a bottom-up 32-bit DIB followed by its 1-bit AND mask."""
    size = image.width
    alpha = image.getchannel("A").tobytes()
    mask_stride = (size + 31) // 32 * 4
    pixels = b""
    mask = b""
    for y in reversed(range(size)):
        pixels += image.crop((0, y, size, y + 1)).tobytes("raw", "BGRA")
        bits = "".join("1" if a == 0 else "0" for a in alpha[y * size:(y + 1) * size])
        mask += int(bits, 2).to_bytes(size // 8, "big").ljust(mask_stride, b"\0")

    # BITMAPINFOHEADER. The height counts both the pixels and the mask.
    header = struct.pack("<IiiHHIIiiII", 40, size, size * 2, 1, 32, 0, len(pixels) + len(mask), 0, 0, 0, 0)
    return header + pixels + mask


def make_cur(images, hotspot):
    header = struct.pack("<HHH", 0, 2, len(images))
    body = b""
    data_start = 6 + 16 * len(images)
    for image in images:
        size = image.width
        x, y = (int(p * size / 32 + 0.5) for p in hotspot)
        data = cursor_image(image)
        header += struct.pack("<BBBBHHII", size % 256, size % 256, 0, 0, x, y, len(data), data_start + len(body))
        body += data
    return header + body


def riff_chunk(name, data):
    padding = b"\0" * (len(data) % 2)
    return name + struct.pack("<I", len(data)) + data + padding


def make_ani(frames):
    anih = struct.pack("<9I", 36, len(frames), len(frames), 0, 0, 0, 0, FRAME_TICKS, 1)
    icons = b"".join(riff_chunk(b"icon", frame) for frame in frames)
    return riff_chunk(b"RIFF", b"ACON" + riff_chunk(b"anih", anih) + riff_chunk(b"LIST", b"fram" + icons))


def build_cursors():
    jobs = []
    for name in CURSOR_INFO:
        if name in ANIMATED:
            jobs += [(name, size, frame) for size in ANIMATED_SIZES for frame in range(FRAMES)]
        else:
            jobs += [(name, size, 0) for size in SIZES]
    images = render(jobs)

    CURSORS.mkdir(exist_ok=True)
    for name, (_, hotspot) in CURSOR_INFO.items():
        if name in ANIMATED:
            frames = [
                make_cur([images[name, size, frame] for size in ANIMATED_SIZES], hotspot)
                for frame in range(FRAMES)
            ]
            (CURSORS / f"{name}.ani").write_bytes(make_ani(frames))
        else:
            cur = make_cur([images[name, size, 0] for size in SIZES], hotspot)
            (CURSORS / f"{name}.cur").write_bytes(cur)


def build_exe():
    with tempfile.TemporaryDirectory() as tmp:
        banner = Path(tmp) / "window.png"
        icon = Path(tmp) / "setup.ico"
        screenshot(banner, 572, 148, BANNER_CSS, "${img(name, 56)}")
        save_icon(icon)

        command = [
            CSC,
            "/nologo",
            "/target:winexe",
            "/optimize",
            f"/out:{EXE}",
            f"/win32icon:{icon}",
            "/r:System.Web.Extensions.dll",
            f"/resource:{banner},window.png",
        ]
        command += [f"/resource:{path},{path.name}" for path in sorted(CURSORS.iterdir())]
        command.append(str(SRC / "Setup.cs"))
        result = subprocess.run(command, capture_output=True, text=True)
        if result.returncode:
            raise SystemExit(result.stdout)


def main():
    build_cursors()
    print(f"{len(CURSOR_INFO)} cursors in {CURSORS}")

    cell = "<div><p>${label}</p><span>${img(name, 88)}</span><span>${img(name, 88)}</span></div>"
    screenshot(ROOT / "cursors.png", 1200, 476, PREVIEW_CSS, cell)

    build_exe()
    print(f"{EXE.name}, {EXE.stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
