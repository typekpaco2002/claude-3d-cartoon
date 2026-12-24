"""Measure a finished short and compare it with ten shorts of this style that got 10 to 37 million views each.
  python measure.py film.mp4
needs: pip install opencv-python numpy faster-whisper   (faster-whisper only for the speech numbers), ffmpeg on the PATH"""
import subprocess, sys
import cv2, numpy as np

# name: (median of the ten, lowest, highest, better direction in words)
TEN = {"length s": (59.5, 39.1, 64.8), "picture jumps": (1, 0, 11), "still picture %": (2, 0, 4), "camera moves %": (47.5, 25, 61), "brightness": (108, 65, 139),
       "saturation": (117, 71, 161), "dark pixels %": (6.3, 2.5, 28.4), "words per second": (3.71, 3.46, 4.08), "longest pause s": (0.52, 0.0, 0.98), "first word at s": (0.0, 0.0, 0.0)}


def picture(path):
    cap = cv2.VideoCapture(path); fps = cap.get(5) or 30; prev = hist = None; jumps, still, move, br, sat, dark, i = [], 0, [], [], [], [], 0
    while True:
        ok, im = cap.read()
        if not ok: break
        im = cv2.resize(im, (180, 320) if im.shape[0] >= im.shape[1] else (320, 180), interpolation=cv2.INTER_AREA)
        g, hsv = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY), cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
        h = cv2.calcHist([hsv], [0, 1], None, [24, 16], [0, 180, 0, 256]); cv2.normalize(h, h, 1, 0, cv2.NORM_L1)
        if prev is not None:
            d = float(np.mean(cv2.absdiff(g, prev)))
            if cv2.compareHist(hist, h, cv2.HISTCMP_BHATTACHARYYA) > .42 and d > 22 and (not jumps or i / fps - jumps[-1] > .25): jumps.append(round(i / fps, 2))
            still += d < .6; s, _ = cv2.phaseCorrelate(prev.astype(np.float32), g.astype(np.float32)); move.append(np.hypot(*s) > .4)
        prev, hist = g, h
        if i % 10 == 0: br.append(g.mean()); sat.append(hsv[..., 1].mean()); dark.append((g < 28).mean())
        i += 1
    return {"length s": i / fps, "picture jumps": len(jumps), "still picture %": 100 * still / i, "camera moves %": 100 * np.mean(move), "brightness": np.mean(br), "saturation": np.mean(sat), "dark pixels %": 100 * np.mean(dark)}, jumps


def speech(path, dur):
    try: from faster_whisper import WhisperModel
    except ImportError: print("(no faster-whisper installed, speech skipped)"); return {}
    pcm = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True).stdout, np.float32)
    if not len(pcm): return {}
    seg, _ = WhisperModel("small.en", device="cpu", compute_type="int8").transcribe(pcm, word_timestamps=True, language="en"); W = [w for s in seg for w in s.words]
    if not W: return {}
    return {"words per second": len(W) / dur, "longest pause s": max([b.start - a.end for a, b in zip(W, W[1:])] or [0]), "first word at s": W[0].start}


if __name__ == "__main__":
    m, jumps = picture(sys.argv[1]); m.update(speech(sys.argv[1], m["length s"]))
    print(f"{'':20}{'yours':>8}{'the ten':>10}   range"); 
    for k, v in m.items():
        t, lo, hi = TEN[k]; print(f"{k:20}{v:8.1f}{t:10.1f}   {lo:g} to {hi:g}{'' if lo - .05 <= v <= hi + .05 else '   <-- outside'}")
    if jumps: print("the picture jumps at:", ", ".join(map(str, jumps)), "s")
    print("\nThe differences are your to-do list. Put the biggest ones into your notes.")
