"""Offline publisher. Run node tools/teacher-lines.cjs, then this script with a licensed WAV.
Requires vieneu==3.9.2, truststore and ffmpeg. Only publish reviewed MP3s and index.json.
"""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess

import truststore
truststore.inject_into_ssl()
os.environ.setdefault("HF_HOME", str(Path("scratch/voice198/hf").resolve()))
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
os.environ.setdefault("HF_HUB_DOWNLOAD_TIMEOUT", "180")
import soundfile as sf
from vieneu import Vieneu

parser = argparse.ArgumentParser()
parser.add_argument("reference", type=Path)
parser.add_argument("--limit", type=int)
parser.add_argument("--out", type=Path, default=Path("scratch/teacher-v2"))
args = parser.parse_args()
out = args.out
out.mkdir(exist_ok=True, parents=True)
lines = json.loads(Path("scratch/teacher-lines-v2.json").read_text(encoding="utf8"))
# The displayed curriculum is the sole source of narration.
tts = Vieneu(backend="onnx", precision="int8")
index = out / "index.json"
ready = json.loads(index.read_text()) if index.exists() else {}
def pending():
    # A local preview may prioritize a lesson by key. Never synthesize user input.
    catalog = dict(lines[:args.limit])
    queue = out / "next"
    queue.mkdir(exist_ok=True)
    for key in catalog:
        while True:
            request = next(queue.glob("*.key"), None)
            if not request:
                break
            request.unlink(missing_ok=True)
            if request.stem in catalog:
                yield request.stem, catalog[request.stem]
        yield key, catalog[key]

for key, text in pending():
    if not re.fullmatch('[a-f0-9]{8}', key):
        raise ValueError(key)
    dest = out / (key + ".mp3")
    if key in ready and dest.is_file():
        continue
    tmp = out / "voice.wav"
    try:
        audio = tts.infer(text, ref_audio=str(args.reference), denoise=False)
    except Exception as error:
        print("Skipped", key, error, flush=True)
        continue
    sf.write(tmp, audio, tts.sample_rate)
    subprocess.run(["ffmpeg","-loglevel","error","-y","-i",str(tmp),"-ar","24000","-b:a","64k",str(dest)],check=True)
    tmp.unlink()
    ready[key] = 1
    stage = index.with_suffix(".tmp")
    stage.write_text(json.dumps(ready, separators=(',', ':')))
    stage.replace(index)
    print(len(ready), key, flush=True)
