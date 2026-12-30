#!/usr/bin/env python3
"""成片抽帧拼图与音量自检工具（每秒抽 2 帧，拼图带时间戳标签，附音量统计）。"""
import argparse
import json
import math
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


def ffprobe_info(video: Path) -> dict:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height,r_frame_rate,channels", "-of", "json", str(video)],
        text=True, encoding="utf-8", timeout=60,
    )
    return json.loads(out)


def loudness(video: Path) -> dict:
    proc = subprocess.run(
        ["ffmpeg", "-i", str(video), "-af", "volumedetect", "-vn", "-f", "null", "-"],
        capture_output=True, text=True, encoding="utf-8", errors="ignore", timeout=180,
    )
    txt = proc.stderr or ""
    mean = re.search(r"mean_volume:\s*([-\d.]+)\s*dB", txt)
    peak = re.search(r"max_volume:\s*([-\d.]+)\s*dB", txt)
    return {
        "meanVolumeDb": float(mean.group(1)) if mean else None,
        "maxVolumeDb": float(peak.group(1)) if peak else None,
    }


def main() -> None:
    ap = argparse.ArgumentParser(description="从视频抽帧拼成质检总览图")
    ap.add_argument("--video", required=True)
    ap.add_argument("--out-dir", default="", help="输出目录（默认 <视频所在目录>/qc_<视频名>）")
    ap.add_argument("--per-second", type=float, default=2.0)
    ap.add_argument("--cols", type=int, default=4)
    ap.add_argument("--per-sheet", type=int, default=16)
    ap.add_argument("--max-frames", type=int, default=96)
    args = ap.parse_args()

    video = Path(args.video).expanduser().resolve()
    if not video.exists():
        raise SystemExit(f"视频不存在：{video}")
    info = ffprobe_info(video)
    dur = float(info.get("format", {}).get("duration", 0))
    out_dir = Path(args.out_dir).resolve() if args.out_dir else video.parent / f"qc_{video.stem}"
    frames_dir = out_dir / "frames"
    frames_dir.mkdir(parents=True, exist_ok=True)

    count = max(1, min(args.max_frames, int(math.ceil(dur * args.per_second))))
    # 均匀覆盖整个视频（避开最末纯黑 1 帧导致误判，但保留结尾关电视帧）
    times = [round(dur * (i + 0.5) / count, 3) for i in range(count)]

    def grab(pair):
        idx, t = pair
        fp = frames_dir / f"f_{idx:03d}_{t:.2f}s.png"
        subprocess.run(
            ["ffmpeg", "-y", "-v", "error", "-ss", f"{t:.3f}", "-i", str(video), "-frames:v", "1", str(fp)],
            check=True, timeout=60,
        )
        return idx, t, fp

    with ThreadPoolExecutor(max_workers=4) as ex:
        grabbed = list(ex.map(grab, enumerate(times)))

    try:
        font = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 20)
    except Exception:
        font = ImageFont.load_default()

    sheets = []
    per_sheet = args.per_sheet
    for s in range(0, len(grabbed), per_sheet):
        chunk = grabbed[s : s + per_sheet]
        sample_im = Image.open(chunk[0][2])
        tw = 480
        th = int(tw * sample_im.height / sample_im.width)
        header = 32
        rows = (len(chunk) + args.cols - 1) // args.cols
        sheet = Image.new("RGB", (args.cols * tw, rows * (th + header)), (18, 20, 26))
        draw = ImageDraw.Draw(sheet)
        for j, (_, t, fp) in enumerate(chunk):
            im = Image.open(fp).convert("RGB").resize((tw, th), Image.LANCZOS)
            cx, cy = (j % args.cols) * tw, (j // args.cols) * (th + header)
            draw.rectangle([cx, cy, cx + tw, cy + header], fill=(25, 28, 36))
            draw.text((cx + 8, cy + 5), f"t={t:05.2f}s", fill=(255, 220, 90), font=font)
            sheet.paste(im, (cx, cy + header))
        sp = out_dir / f"sheet_{s // per_sheet + 1:02d}.jpg"
        sheet.save(sp, quality=90)
        sheets.append(str(sp))

    vol = loudness(video)
    v_streams = [st for st in info.get("streams", []) if st.get("codec_type") == "video"]
    a_streams = [st for st in info.get("streams", []) if st.get("codec_type") == "audio"]
    warnings = []
    if not a_streams:
        warnings.append("成片没有音轨！")
    if vol["maxVolumeDb"] is not None and vol["maxVolumeDb"] > -0.3:
        warnings.append(f"峰值音量过高可能削波（max_volume={vol['maxVolumeDb']} dB）")
    if vol["meanVolumeDb"] is not None and vol["meanVolumeDb"] < -28:
        warnings.append(f"整体音量偏小（mean_volume={vol['meanVolumeDb']} dB）")

    report = {
        "video": str(video),
        "durationSec": dur,
        "width": v_streams[0].get("width") if v_streams else None,
        "height": v_streams[0].get("height") if v_streams else None,
        "hasAudio": bool(a_streams),
        "volume": vol,
        "warnings": warnings,
        "sheets": sheets,
        "frameCount": len(grabbed),
    }
    (out_dir / "qc_report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
