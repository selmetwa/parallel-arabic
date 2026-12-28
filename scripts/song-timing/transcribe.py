"""Transcribe a vocal track with word timestamps, to tell which lyric section is sung where. Usage: transcribe.py vocals.wav medium"""
import sys
from faster_whisper import WhisperModel
m = WhisperModel(sys.argv[2], device="cpu", compute_type="int8")
segs, _ = m.transcribe(sys.argv[1], language="ar", word_timestamps=True, vad_filter=False, condition_on_previous_text=False)
for s in segs:
    print(f"{s.start:7.2f}-{s.end:7.2f} {s.text.strip()}")
    print("        " + " ".join(f"{w.word.strip()}@{w.start:.1f}" for w in s.words))
