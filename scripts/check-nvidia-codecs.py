"""Probe real NVENC and NVDEC with a short generated clip. No media or credentials are uploaded."""

import argparse
import json
import subprocess
import tempfile
from pathlib import Path


def run(command):
    result = subprocess.run(command, check=False, capture_output=True, text=True, timeout=45)
    if result.returncode:
        raise RuntimeError(result.stderr.strip() or f"Command exited with code {result.returncode}")
    return result.stdout


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ffmpeg", default="ffmpeg")
    parser.add_argument("--ffprobe", default="ffprobe")
    args = parser.parse_args()
    print(run(["nvidia-smi", "--query-gpu=name,driver_version", "--format=csv,noheader"]).strip(), flush=True)
    failures = []
    with tempfile.TemporaryDirectory(prefix="cutlane-nvidia-") as folder:
        for codec, encoder in [("h264", "h264_nvenc"), ("hevc", "hevc_nvenc")]:
            video = Path(folder) / f"{codec}.mp4"
            try:
                run([args.ffmpeg, "-nostdin", "-v", "error", "-f", "lavfi", "-i",
                     "testsrc2=s=320x240:r=24:d=1", "-c:v", encoder, "-pix_fmt", "yuv420p", str(video)])
                streams = json.loads(run([args.ffprobe, "-v", "error", "-show_streams", "-of", "json", str(video)]))
                if not any(stream["codec_name"] == codec for stream in streams["streams"]):
                    raise RuntimeError(f"{encoder} did not produce {codec} output.")
                print(f"PASS {encoder}", flush=True)
            except (RuntimeError, subprocess.TimeoutExpired) as error:
                failures.append(f"FAIL {encoder}: {error}")
                continue
            try:
                run([args.ffmpeg, "-nostdin", "-v", "error", "-hwaccel", "cuda", "-hwaccel_output_format", "cuda",
                     "-i", str(video), "-an", "-vf", "hwdownload,format=nv12", "-f", "null", "-"])
                print(f"PASS {codec} NVDEC", flush=True)
            except (RuntimeError, subprocess.TimeoutExpired) as error:
                failures.append(f"FAIL {codec} NVDEC: {error}")
    for failure in failures:
        print(failure, flush=True)
    return bool(failures)


if __name__ == "__main__":
    raise SystemExit(main())
