"""Look at and export an animation written in code. The page must define window.renderAt(seconds).
  python anim.py setup                          installs what is missing (playwright + chromium, pillow, ffmpeg)
  python anim.py three                          downloads three.js r171 into ./three (only for 3D)
  python anim.py shot   film.html 0,2.5,5       full-size PNGs of those seconds in frames/
  python anim.py sheet  film.html 4 6 12        12 moments between 4 s and 6 s on one picture (check movement with this)
  python anim.py export film.html 10 film.mp4   the finished video, 10 seconds long
options: --size 1080x1920 (default 1920x1080)   --fps 30   --audio sound.wav (export only)"""
import functools, http.server, io, shutil, subprocess, sys, tarfile, threading, urllib.request
from pathlib import Path

ROOT = Path.cwd()
args, opt = [], {"size": "1920x1080", "fps": "30", "audio": ""}
it = iter(sys.argv[1:])
for x in it:
    if x.startswith("--"): opt[x[2:]] = next(it)
    else: args.append(x)
W, H = map(int, opt["size"].split("x"))


def setup():
    pip = [sys.executable, "-m", "pip", "install", "-q"]
    subprocess.run(pip + ["playwright", "pillow", "imageio-ffmpeg"], check=True)
    subprocess.run([sys.executable, "-m", "playwright", "install", "chromium"], check=True)
    print("ready")


def three(version="0.171.0"):
    data = urllib.request.urlopen(f"https://registry.npmjs.org/three/-/three-{version}.tgz", timeout=120).read()
    n = 0
    with tarfile.open(fileobj=io.BytesIO(data)) as t:
        for m in t.getmembers():
            if not m.isfile() or ".." in m.name: continue
            if m.name in ("package/build/three.module.js", "package/build/three.core.js"): dst = ROOT / "three" / Path(m.name).name
            elif m.name.startswith("package/examples/jsm/"): dst = ROOT / "three/addons" / m.name[len("package/examples/jsm/"):]
            else: continue
            dst.parent.mkdir(parents=True, exist_ok=True); dst.write_bytes(t.extractfile(m).read()); n += 1
    print(n, "files in ./three")


def ffmpeg():
    if shutil.which("ffmpeg"): return "ffmpeg"
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".mjs": "text/javascript"}
    def log_message(self, *a): pass


def frames(html, seconds, kind="png"):
    """yields (second, picture bytes) for every second asked for"""
    from playwright.sync_api import sync_playwright
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    gpu = {"win32": ["--use-angle=d3d11"], "darwin": ["--use-angle=metal"]}.get(sys.platform, [])
    with sync_playwright() as p:
        b = p.chromium.launch(args=gpu + ["--ignore-gpu-blocklist"])
        pg = b.new_page(viewport={"width": W, "height": H})
        pg.on("console", lambda m: print("console:", m.text) if m.type in ("error", "warning") else None)
        pg.on("pageerror", lambda e: print("page error:", e))
        pg.goto(f"http://127.0.0.1:{srv.server_port}/{html}")
        pg.wait_for_function("typeof window.renderAt === 'function'", timeout=60000)
        for s in seconds:
            pg.evaluate("async s => { await window.renderAt(s) }", s)
            yield s, pg.screenshot(type=kind, **({"quality": 97} if kind == "jpeg" else {}))
        b.close()
    srv.shutdown()


def shot(html, secs):
    (ROOT / "frames").mkdir(exist_ok=True)
    for s, data in frames(html, [float(x) for x in secs.split(",")]):
        out = ROOT / "frames" / f"{Path(html).stem}_{s:.2f}s.png"; out.write_bytes(data); print("wrote", out.relative_to(ROOT))


def sheet(html, a, b, n="12"):
    from PIL import Image, ImageDraw, ImageFont
    a, b, n = float(a), float(b), int(n); cols = 4 if W >= H else 6; tw = 2000 // cols; th = round(tw * H / W); rows = -(-n // cols)
    im = Image.new("RGB", (cols * tw, rows * th)); d = ImageDraw.Draw(im)
    try: font = ImageFont.load_default(20)
    except TypeError: font = ImageFont.load_default()
    for i, (s, data) in enumerate(frames(html, [a + (b - a) * i / max(1, n - 1) for i in range(n)])):
        x, y = i % cols * tw, i // cols * th
        im.paste(Image.open(io.BytesIO(data)).convert("RGB").resize((tw, th), Image.LANCZOS), (x, y))
        d.rectangle((x, y, x + 76, y + 26), fill="black"); d.text((x + 6, y + 2), f"{s:.2f}", fill="white", font=font)
    (ROOT / "frames").mkdir(exist_ok=True); out = ROOT / "frames" / f"sheet_{Path(html).stem}_{a:.2f}-{b:.2f}.png"; im.save(out); print("wrote", out.relative_to(ROOT))


def export(html, seconds, out="film.mp4"):
    fps = int(opt["fps"]); n = round(float(seconds) * fps)
    snd = ["-i", opt["audio"], "-map", "0:v", "-map", "1:a", "-c:a", "aac", "-b:a", "256k"] if opt["audio"] else []
    ff = subprocess.Popen([ffmpeg(), "-y", "-v", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", str(fps), "-i", "-", *snd,
                           "-c:v", "libx264", "-crf", "19", "-preset", "medium", "-pix_fmt", "yuv420p", "-t", str(n / fps), "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    for i, (s, data) in enumerate(frames(html, [i / fps for i in range(n)], "jpeg")):
        ff.stdin.write(data)
        if i % 60 == 0: print(f"{i}/{n}", flush=True)
    ff.stdin.close()
    if ff.wait(): raise SystemExit("ffmpeg failed")
    print("wrote", out)


if __name__ == "__main__":
    cmds = {"setup": setup, "three": three, "shot": shot, "sheet": sheet, "export": export}
    if not args or args[0] not in cmds: raise SystemExit(__doc__)
    cmds[args[0]](*args[1:])
