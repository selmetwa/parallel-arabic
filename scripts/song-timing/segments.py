"""Find sung phrases in a separated vocal track: frames with energy above a threshold, merged across short breaths."""
import sys, numpy as np, soundfile as sf
path, gap_merge, min_len = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
x, sr = sf.read(path); x = x.mean(axis=1) if x.ndim > 1 else x
hop = int(sr * 0.02); n = len(x) // hop
rms = np.sqrt(np.mean(x[: n * hop].reshape(n, hop) ** 2, axis=1))
db = 20 * np.log10(rms + 1e-9)
db = np.convolve(db, np.ones(5) / 5, mode="same")
peak = np.percentile(db, 98); thr = peak - 30
voiced = db > thr
segs, start = [], None
for i, v in enumerate(voiced):
    t = i * 0.02
    if v and start is None: start = t
    if not v and start is not None: segs.append([start, t]); start = None
if start is not None: segs.append([start, n * 0.02])
merged = []
for s, e in segs:
    if merged and s - merged[-1][1] < gap_merge: merged[-1][1] = e
    else: merged.append([s, e])
merged = [m for m in merged if m[1] - m[0] >= min_len]
print(f"threshold {thr:.1f} dB (peak {peak:.1f}); {len(merged)} phrases")
for s, e in merged: print(f"{s:7.2f} - {e:7.2f}  ({e - s:5.2f}s)")
