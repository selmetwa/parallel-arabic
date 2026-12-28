"""For each guess time, find the quietest 0.1s point within +-1s in the vocal track (the breath between lines)."""
import sys, numpy as np, soundfile as sf
x, sr = sf.read(sys.argv[1]); x = x.mean(axis=1) if x.ndim > 1 else x
hop = int(sr * 0.02); n = len(x) // hop
db = 20 * np.log10(np.sqrt(np.mean(x[: n * hop].reshape(n, hop) ** 2, axis=1)) + 1e-9)
db = np.convolve(db, np.ones(5) / 5, mode="same")
for g in map(float, sys.argv[2:]):
    lo, hi = int((g - 1) / 0.02), int((g + 1) / 0.02)
    i = lo + int(np.argmin(db[lo:hi]))
    # the line starts where the voice comes back after the dip
    j = i
    while j < n - 1 and db[j] < db[i] + 8: j += 1
    print(f"guess {g:7.2f}: dip {i*0.02:7.2f} ({db[i]:.0f} dB), voice back {j*0.02:7.2f}")
