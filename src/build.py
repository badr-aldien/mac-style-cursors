"""Makes everything from draw.js, with Edge as the drawing engine: the files in ../Cursors, the picture for the README,
and ../MouseCursorSetup.exe, with the C# compiler that is part of Windows.

Run: py build.py    (needs Python with Pillow, and Microsoft Edge)"""
import base64, html, io, json, re, struct, subprocess, tempfile
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "Cursors"
CSC = r"C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
SIZES, MOVING_SIZES = [32, 48, 64, 96, 128], [32, 48, 64, 96]
TURN, TICKS = 30, 2  # pictures in one turn of the ring, and how long each shows in 1/60 second: one turn a second
# The point that clicks, on the 32 by 32 grid.
SPOT = {"normal": (4.34, 2.67), "hand": (12, 3), "text": (16, 16), "busy": (16, 16), "working": (4.34, 2.67), "help": (4.34, 2.67), "no": (16, 16), "move": (16, 16),
        "sides": (16, 16), "updown": (16, 16), "corner1": (16, 16), "corner2": (16, 16), "precise": (16, 16), "pen": (3, 3), "up": (16, 5.67),
        "location": (6.67, 3), "person": (6.67, 3)}
MOVING = {"busy", "working"}
NAMES = {"normal": "Normal", "hand": "Link", "text": "Text", "busy": "Busy, spins", "working": "Working, spins", "help": "Help", "no": "Not allowed", "move": "Move",
         "sides": "Resize, sides", "updown": "Resize, up and down", "corner1": "Resize, corner 1", "corner2": "Resize, corner 2", "precise": "Precise", "pen": "Pen",
         "up": "Up arrow", "location": "Location", "person": "Person"}


def edge(body, *options):
    """Runs a page that can use draw.js, and gives back what Edge prints."""
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as t:
        page = Path(t) / "p.html"
        page.write_text(f"<!DOCTYPE html><meta charset=utf-8><body><script>{(HERE / 'draw.js').read_text(encoding='utf-8')}\n{body}</script>", encoding="utf-8")
        return subprocess.run([EDGE, "--headless", "--disable-gpu", "--hide-scrollbars", f"--user-data-dir={t}/edge", "--virtual-time-budget=10000", "--timeout=60000", *options, page.as_uri()],
                              capture_output=True, text=True, encoding="utf-8", timeout=100).stdout


def pictures():
    jobs = [(n, s, k) for n in SPOT for s in (MOVING_SIZES if n in MOVING else SIZES) for k in range(TURN if n in MOVING else 1)]
    out = edge(f"document.body.innerHTML='<pre id=o></pre>';o.textContent={json.dumps(jobs)}.map(([n,s,k])=>[n,s,k,draw(n,s,k*{360 / TURN})].join(' ')).join('\\n')", "--dump-dom")
    text = html.unescape(re.search(r'<pre id="o">(.*?)</pre>', out, re.S)[1])
    got = {}
    for line in text.splitlines():
        n, s, k, data = line.split(" ")
        got[n, int(s), int(k)] = Image.open(io.BytesIO(base64.b64decode(data))).convert("RGBA")
    assert len(got) == len(jobs), f"{len(got)} of {len(jobs)} pictures"
    return got


def photo(file, width, height, css, cell):
    """A picture of all cursors. cell is JavaScript that makes one from n, its name, and t, its title."""
    file.unlink(missing_ok=True)
    edge(f"const im=(n,z)=>`<img src='data:image/png;base64,${{draw(n,z*2)}}' width=${{z}} height=${{z}}>`;document.head.innerHTML+=`<style>{css}</style>`;"
         f"document.body.innerHTML={json.dumps(list(NAMES.items()))}.map(([n,t])=>`{cell}`).join('')",
         "--force-device-scale-factor=2", f"--window-size={width},{height}", f"--screenshot={file}")
    assert file.exists(), f"{file.name} was not made"


def icon(file):
    """The arrow, in the middle of a square."""
    big = Image.open(io.BytesIO(base64.b64decode(re.search(r"<pre>(.*?)</pre>", edge("document.body.innerHTML='<pre>'+draw('normal',1024)+'</pre>'", "--dump-dom"))[1]))).convert("RGBA")
    big = big.crop(big.getchannel("A").point(lambda a: 255 * (a > 8)).getbbox())
    square = Image.new("RGBA", (max(big.size),) * 2)
    square.paste(big, ((square.width - big.width) // 2, (square.height - big.height) // 2))
    square.save(file, sizes=[(s, s) for s in (16, 20, 24, 32, 40, 48, 64, 128, 256)])


def cur(images, spot):
    """One .cur: each size as 32-bit colour with see-through edges, plus the old black and white mask."""
    head, body = struct.pack("<HHH", 0, 2, len(images)), b""
    for im in images:
        n = im.width
        rows = [im.crop((0, y, n, y + 1)).tobytes("raw", "BGRA") for y in reversed(range(n))]
        alpha = im.getchannel("A").tobytes()
        mask = b""
        for y in reversed(range(n)):
            bits = "".join("1" if a == 0 else "0" for a in alpha[y * n:(y + 1) * n])
            mask += int(bits, 2).to_bytes(n // 8, "big").ljust((n + 31) // 32 * 4, b"\0")
        data = struct.pack("<IiiHHIIiiII", 40, n, n * 2, 1, 32, 0, n * n * 4 + len(mask), 0, 0, 0, 0) + b"".join(rows) + mask
        head += struct.pack("<BBBBHHII", n % 256, n % 256, 0, 0, *(int(p * n / 32 + .5) for p in spot), len(data), 6 + 16 * len(images) + len(body))
        body += data
    return head + body


def ani(frames):
    chunk = lambda name, data: name + struct.pack("<I", len(data)) + data + b"\0" * (len(data) % 2)
    anih = struct.pack("<9I", 36, len(frames), len(frames), 0, 0, 0, 0, TICKS, 1)
    return chunk(b"RIFF", b"ACON" + chunk(b"anih", anih) + chunk(b"LIST", b"fram" + b"".join(chunk(b"icon", c) for c in frames)))


got = pictures()
OUT.mkdir(exist_ok=True)
for n, spot in SPOT.items():
    if n in MOVING:
        (OUT / f"{n}.ani").write_bytes(ani([cur([got[n, s, k] for s in MOVING_SIZES], spot) for k in range(TURN)]))
    else:
        (OUT / f"{n}.cur").write_bytes(cur([got[n, s, 0] for s in SIZES], spot))
print(f"{len(SPOT)} cursors in {OUT}")

photo(HERE.parent / "cursors.png", 1200, 476, "*{box-sizing:border-box}body{margin:0;padding:12px;background:#fff;color:#15171c;font:14px Segoe UI;display:grid;grid-template-columns:repeat(6,1fr);gap:10px}"
      "div{border-radius:8px;overflow:hidden;background:#d9dfe8;display:grid;grid-template-columns:1fr 1fr;text-align:center}p{grid-column:1/3;margin:8px 0}span{padding:4px 0 6px}span+span{background:#16181d}",
      "<div><p>${t}</p><span>${im(n,88)}</span><span>${im(n,88)}</span></div>")
with tempfile.TemporaryDirectory() as t:
    t = Path(t)
    photo(t / "window.png", 572, 148, "body{margin:0;background:#e6eaf1;display:grid;grid-template-columns:repeat(9,1fr);height:100vh;align-items:center;justify-items:center}img{display:block}", "${im(n,56)}")
    icon(t / "setup.ico")
    exe = HERE.parent / "MouseCursorSetup.exe"
    made = subprocess.run([CSC, "/nologo", "/target:winexe", "/optimize", f"/out:{exe}", f"/win32icon:{t / 'setup.ico'}", "/r:System.Web.Extensions.dll", f"/resource:{t / 'window.png'},window.png",
                           *(f"/resource:{f},{f.name}" for f in sorted(OUT.iterdir())), str(HERE / "Setup.cs")], capture_output=True, text=True)
    if made.returncode:
        raise SystemExit(made.stdout)
print(f"{exe.name}, {exe.stat().st_size / 1e6:.1f} MB")
