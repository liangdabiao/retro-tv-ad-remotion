#!/usr/bin/env python3
"""把已有配音音频与定稿文案对齐，产出统一的 work/audio/timing.json（含 charStarts）。

文字以文案为准，识别/对齐只负责提供时间。
方法：
  --method energy  免费本地能量分段 + 发声区间映射（零 API 费用，适合无 ASR 时兜底）
  --method apiz    apiz upload（免费）+ apiz align 强制对齐（先告知用户积分消耗，需 --yes）
  --method import  导入已有 apiz align JSON / 带时间戳转写 JSON

同时供 make_voice.py 调用，作为库使用。
"""
from __future__ import annotations

import argparse
import json
import math
import os
import re
import shutil
import subprocess
import sys
from array import array
from pathlib import Path

SR = 48000
CJK_PUNCT = set("，。！？；：、,.!?;:—…·~～「」『』（）()【】《》〈〉“”\"' ")


def is_punct(ch: str) -> bool:
    return ch in CJK_PUNCT or ch.isspace()


def norm_char(ch: str) -> str:
    return ch.strip().lower()


def load_script(path: Path) -> list[dict]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(data, dict):
        data = data.get("lines") or data.get("items") or []
    if not isinstance(data, list) or not data:
        raise SystemExit(f"文案为空或格式不对：{path}（应为数组或 {{'lines': [...]}}）")
    items = []
    for i, it in enumerate(data, 1):
        if isinstance(it, str):
            it = {"text": it}
        text = str(it.get("text", "")).strip()
        if not text:
            raise SystemExit(f"第 {i} 句文案 text 为空")
        row = dict(it)
        row["text"] = text
        row["id"] = str(it.get("id") or f"L{i:02d}")
        role = it.get("role")
        if not role:
            role = "slogan" if it.get("isSlogan") else ("problem" if text.endswith("？") or text.endswith("?") else "how")
        row["role"] = role
        items.append(row)
    return items


def decode_pcm(path: Path) -> array:
    out = subprocess.check_output(
        ["ffmpeg", "-v", "error", "-i", str(path), "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"],
        timeout=300,
    )
    arr = array("h")
    arr.frombytes(out)
    return arr


def write_wav(path: Path, samples: array) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-f", "s16le", "-ar", str(SR), "-ac", "1", "-i", "-", "-c:a", "pcm_s16le", str(path)],
        input=samples.tobytes(), check=True, timeout=300,
    )


def rms_windows(samples: array, win_ms: int = 20) -> tuple[list[float], float]:
    win = max(1, int(SR * win_ms / 1000))
    vals = []
    for i in range(0, len(samples) - win + 1, win):
        chunk = samples[i : i + win]
        vals.append(math.sqrt(sum(float(x) * float(x) for x in chunk) / len(chunk)))
    return vals, win_ms / 1000.0


def find_speech_onset(samples: array, near_sec: float, window_sec: float = 0.4) -> float | None:
    """在 near_sec 附近窗口寻找首个明显发声点的精确时间。"""
    start_i = max(0, int((near_sec - 0.12) * SR))
    end_i = min(len(samples), int((near_sec + window_sec) * SR))
    if end_i - start_i < SR * 0.05:
        return None
    seg = samples[start_i:end_i]
    peak = max(abs(x) for x in seg) or 1
    if peak < 300:
        return None
    thresh = max(180, peak * 0.06)
    win = int(SR * 0.01)
    for i in range(0, len(seg) - win, max(1, win // 2)):
        chunk = seg[i : i + win]
        e = math.sqrt(sum(float(x) * float(x) for x in chunk) / win)
        if e >= thresh:
            return (start_i + i) / SR
    return None


def detect_speech_blocks(samples: array, min_silence: float = 0.085) -> list[tuple[float, float]]:
    vals, hop = rms_windows(samples, 15)
    if not vals:
        return []
    ordered = sorted(vals)
    noise_floor = ordered[int(len(ordered) * 0.15)]
    peak = ordered[-1]
    thresh = max(140.0, min(peak * 0.10, max(noise_floor * 2.6, peak * 0.035)))
    raw = []
    in_s = False
    st = 0
    last_voice = -1
    gap_allow = int(min_silence / hop)
    for idx, v in enumerate(vals):
        if v >= thresh:
            if not in_s:
                st = idx
                in_s = True
            last_voice = idx
        elif in_s and idx - last_voice > gap_allow:
            raw.append((st * hop, (last_voice + 1) * hop))
            in_s = False
    if in_s:
        raw.append((st * hop, (last_voice + 1) * hop))
    # 去掉过短爆点并合并过近段
    blocks: list[tuple[float, float]] = []
    for a, b in raw:
        if b - a < 0.055:
            continue
        if blocks and a - blocks[-1][1] < 0.05:
            blocks[-1] = (blocks[-1][0], b)
        else:
            blocks.append((a, b))
    return blocks


def assign_blocks_to_lines(blocks: list[tuple[float, float]], weights: list[float]) -> list[tuple[list[int], list[int]]]:
    """把连续 speech blocks 保序切分给 N 句文案（DP 使各句发声时长占比接近字数占比）。"""
    n = len(weights)
    m = len(blocks)
    if n == 0:
        return []
    durs = [max(0.03, b - a) for a, b in blocks]
    total_dur = sum(durs)
    total_w = sum(weights)
    # 若块太少，先按字数比例把最长的块切开直到 >= n
    blocks = list(blocks)
    while len(blocks) < n and blocks:
        # 找最长块对半切
        k = max(range(len(blocks)), key=lambda j: blocks[j][1] - blocks[j][0])
        a, b = blocks[k]
        if b - a < 0.12:
            break
        mid = (a + b) / 2
        blocks[k : k + 1] = [(a, mid), (mid, b)]
    m = len(blocks)
    durs = [max(0.03, b - a) for a, b in blocks]
    total_dur = sum(durs)

    # dp[i][j]: 前 j 个块分给前 i 句的最小代价，记录分割点
    INF = float("inf")
    dp = [[INF] * (m + 1) for _ in range(n + 1)]
    prev = [[0] * (m + 1) for _ in range(n + 1)]
    dp[0][0] = 0.0
    target = [w / total_w * total_dur for w in weights]
    for i in range(1, n + 1):
        for j in range(i, m + 1):
            acc = 0.0
            for k in range(j - 1, i - 2, -1):
                acc += durs[k]
                if dp[i - 1][k] < INF:
                    cost = dp[i - 1][k] + ((acc - target[i - 1]) ** 2) / max(0.15, target[i - 1])
                    # 句间静音不宜过大（罚超长跨段）
                    if k < j - 1:
                        gaps = blocks[k + 1][0] - blocks[k][1]
                        cost += max(0.0, gaps - 0.18) * 3.0
                    if cost < dp[i][j]:
                        dp[i][j] = cost
                        prev[i][j] = k
    if dp[n][m] == INF:
        # 均匀回退
        groups = [[] for _ in range(n)]
        for idx in range(m):
            groups[min(n - 1, idx * n // m)].append(idx)
        return groups

    groups_rev = []
    j = m
    for i in range(n, 0, -1):
        k = prev[i][j]
        groups_rev.append(list(range(k, j)))
        j = k
    return list(reversed(groups_rev))


def line_speech_time_samples(char_indices: list[int], n_chars: int, blocks: list[tuple[float, float]]) -> list[float]:
    """把非标点字符位置映射到本句发声区间（跳过句内静音）。"""
    spans = []
    for a, b in blocks:
        spans.append((a, max(a + 0.01, b)))
    total_speech = sum(b - a for a, b in spans) or 0.01
    m = len(char_indices)
    out = []
    for pos in char_indices:
        frac = (pos + 0.15) / max(1, m)
        target = frac * total_speech
        acc = 0.0
        t = spans[0][0]
        for a, b in spans:
            if target <= acc + (b - a) or (a, b) == spans[-1]:
                t = a + max(0.0, min(b - a, target - acc))
                break
            acc += b - a
        out.append(t)
    return out


def chars_from_starts(text: str, nonpunct_starts: list[float], nonpunct_indices: list[int], seg_end: float) -> list[float]:
    res = [0.0] * len(text)
    for idx, t in zip(nonpunct_indices, nonpunct_starts):
        res[idx] = t
    # 补齐标点与首尾字符：取下一个已定位字符的起始时间（标点在原词开口时同步出现）
    next_t = nonpunct_starts[0] if nonpunct_starts else seg_end
    for i in range(len(text) - 1, -1, -1):
        if i in nonpunct_indices:
            next_t = res[i]
        else:
            res[i] = next_t
    # 单调非递减保护
    for i in range(1, len(res)):
        if res[i] < res[i - 1]:
            res[i] = res[i - 1]
    return [round(x, 4) for x in res]


def align_energy(samples: array, items: list[dict]) -> dict:
    blocks = detect_speech_blocks(samples)
    weights = [max(2, sum(1 for ch in it["text"] if not is_punct(ch))) for it in items]
    if not blocks:
        # 完全检测不到发声时的纯比例兜底（明确标注 approximate）
        dur = len(samples) / SR
        per = dur / len(items)
        segs = []
        for i, it in enumerate(items):
            st, en = i * per + 0.05, (i + 1) * per - 0.08
            np_idx = [j for j, c in enumerate(it["text"]) if not is_punct(c)]
            starts = [st + (en - st) * (k / max(1, len(np_idx))) for k in range(len(np_idx))]
            segs.append(make_seg(i, it, st, en, chars_from_starts(it["text"], starts, np_idx, en), "energy-fallback", True))
        return {"sampleRate": SR, "totalVoiceDuration": round(dur, 4), "approximate": True, "segments": segs}

    groups = assign_blocks_to_lines(blocks, weights)
    segs = []
    prev_end = 0.0
    for i, (it, g) in enumerate(zip(items, groups)):
        line_blocks = [blocks[j] for j in g] if g else [(prev_end, min(len(samples) / SR, prev_end + 0.6))]
        st = max(prev_end, line_blocks[0][0] - 0.015)
        en = max(st + 0.15, line_blocks[-1][1] + 0.03)
        np_idx = [j for j, c in enumerate(it["text"]) if not is_punct(c)]
        starts = line_speech_time_samples(np_idx, len(it["text"]), line_blocks)
        if starts:
            starts[0] = max(st, starts[0] - 0.03)
        segs.append(make_seg(i, it, st, en, chars_from_starts(it["text"], starts, np_idx, en), "energy", False))
        prev_end = en
    dur = len(samples) / SR
    return {
        "sampleRate": SR,
        "totalVoiceDuration": round(dur, 4),
        "approximate": False,
        "charTimingPrecision": "line-exact_char-estimated",
        "alignMethod": "energy",
        "segments": segs,
    }


def make_seg(i: int, it: dict, st: float, en: float, char_starts: list[float], method: str, approx: bool) -> dict:
    return {
        "index": i + 1,
        "id": it["id"],
        "text": it["text"],
        "role": it.get("role", "how"),
        "startSec": round(st, 4),
        "endSec": round(en, 4),
        "duration": round(max(0.05, en - st), 4),
        "charStarts": char_starts,
        "alignMethod": method,
        "approximate": approx,
    }


# ---------------- apiz upload + align ----------------

def find_cli(name: str, extra_paths: list[str]) -> str:
    p = shutil.which(name)
    if p:
        return p
    for ep in extra_paths:
        if os.path.isfile(ep):
            return ep
    raise SystemExit(f"找不到 {name} CLI，请确认已安装并在 PATH 中")


def run_json(cmd: list[str], timeout: int = 600) -> tuple[dict | list | str, str]:
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, encoding="utf-8", errors="replace")
    raw = (proc.stdout or "").strip()
    if proc.returncode != 0 or not raw:
        msg = (proc.stderr or raw)[:600]
        if "403" in msg and ("限制" in msg or "limit" in msg.lower()):
            raise SystemExit(f"apiz 触发当日调用上限（HTTP 403），不要重试，请换 provider 或明天再用：{msg}")
        raise SystemExit(f"命令失败（exit {proc.returncode}）：{' '.join(cmd[:2])}\n{msg}")
    try:
        return json.loads(raw), raw
    except json.JSONDecodeError:
        # 有些命令 stdout 带前缀日志，尝试找第一个 { 或 [
        for ch in ("{", "["):
            pos = raw.find(ch)
            if pos != -1:
                try:
                    return json.loads(raw[pos:]), raw
                except Exception:
                    pass
        return raw, raw


def deep_find_url(obj, prefer_keys=("file_url", "public_url", "url", "download_url")) -> str | None:
    found = []

    def walk(x):
        if isinstance(x, dict):
            for k, v in x.items():
                if isinstance(v, str) and v.startswith("http") and ("url" in k.lower() or k.lower() in prefer_keys):
                    prio = 0 if k in prefer_keys else 1
                    found.append((prio, v))
            for v in x.values():
                walk(v)
        elif isinstance(x, list):
            for v in x:
                walk(v)

    walk(obj)
    found.sort(key=lambda t: t[0])
    return found[0][1] if found else None


def collect_word_dicts(obj) -> list[dict]:
    """从 apiz align / 常见 ASR JSON 中收集 {text, start, end} 叶级词对象，单位统一为秒。"""
    candidates = []

    def num(v):
        if isinstance(v, (int, float)):
            return float(v)
        if isinstance(v, str):
            try:
                return float(v)
            except Exception:
                return None
        return None

    def walk(x, in_words=False):
        if isinstance(x, dict):
            keys = {k.lower(): k for k in x.keys()}
            sk = next((keys[k] for k in ("start_time", "starttime", "start", "begin_time", "begintime", "offset") if k in keys), None)
            ek = next((keys[k] for k in ("end_time", "endtime", "end", "finish_time") if k in keys), None)
            tk = next((keys[k] for k in ("text", "word", "content", "value") if k in keys), None)
            if sk and tk and (ek or keys.get("duration")):
                st = num(x[sk])
                en = num(x[ek]) if ek else None
                if en is None:
                    d = num(x[keys.get("duration")])
                    if st is not None and d is not None:
                        en = st + d
                txt = str(x[tk])
                if st is not None and en is not None and txt.strip():
                    candidates.append((st, en, txt, in_words))
            for k, v in x.items():
                walk(v, in_words or k.lower() in {"words", "word_list", "tokens", "subtitles"})
        elif isinstance(x, list):
            for v in x:
                walk(v, in_words)

    walk(obj)
    if not candidates:
        return []
    # 过滤容器级大段：优先 words 内的短词
    leaf = [c for c in candidates if c[3] or len(c[2].strip()) <= 6]
    if not leaf:
        leaf = candidates
    # 按起始时间排序，去掉与已保留区间高度重复的父级块
    leaf.sort(key=lambda c: (c[0], -(c[1] - c[0]) if not c[3] else 0))
    max_start = max(c[0] for c in leaf)
    # 判断时间单位：s / ms / us
    unit_div = 1.0
    if max_start > 100000:
        unit_div = 1000000.0
    elif max_start > 400:
        unit_div = 1000.0

    out = []
    last_end = -1.0
    for st, en, txt, _ in sorted(leaf, key=lambda c: (c[0], c[1])):
        st_s, en_s = st / unit_div, en / unit_div
        if en_s < st_s:
            continue
        # 跳过完全落在上一叶节点内部且文本更长的父容器
        if out and st_s >= out[-1][0] - 0.001 and en_s <= out[-1][1] + 0.02 and len(txt) > len(out[-1][2]) + 2:
            continue
        if out and abs(st_s - out[-1][0]) < 1e-4 and abs(en_s - out[-1][1]) < 1e-4:
            continue
        out.append((st_s, en_s, txt.strip()))
    out.sort(key=lambda t: t[0])
    return [{"text": t, "start": round(s, 4), "end": round(e, 4)} for s, e, t in out]


def parse_align_json_to_segments(data, audio_duration: float, items: list[dict]) -> dict:
    words = collect_word_dicts(data)
    if len(words) < 3:
        raise SystemExit("未能从对齐结果中解析出足够的词级时间戳（<3 个）。请检查 apiz align 输出或改用 --method energy。")

    # 展开成字符流 [(ch, start, end)]
    char_stream: list[tuple[str, float, float]] = []
    for w in words:
        t = w["text"]
        clean = [c for c in t if not is_punct(c)]
        if not clean:
            continue
        span = max(0.02, w["end"] - w["start"])
        for k, ch in enumerate(clean):
            cs = w["start"] + span * (k / len(clean))
            ce = w["start"] + span * ((k + 1) / len(clean))
            char_stream.append((ch.lower(), cs, ce))
    if not char_stream:
        raise SystemExit("对齐结果中没有可匹配的中英文字符。")

    segs = []
    cursor = 0
    prev_end = 0.0
    for i, it in enumerate(items):
        text = it["text"]
        np_idx = [j for j, c in enumerate(text) if not is_punct(c)]
        line_chars = [text[j].lower() for j in np_idx]
        if not line_chars:
            line_chars = [text[0]]
        # 贪心 + 前瞻窗口匹配字流
        matched_times = []
        matched_indices = []
        local_cursor = cursor
        approx = False
        for ci, ch in enumerate(line_chars):
            found = -1
            # 窗口随进度收缩，避免错配到后面口号重复段
            remaining_lines_chars = sum(max(1, sum(1 for c in x["text"] if not is_punct(c))) for x in items[i + 1 :])
            window = max(4, min(28, len(char_stream) - local_cursor - remaining_lines_chars + 6))
            for k in range(local_cursor, min(len(char_stream), local_cursor + max(1, window))):
                if char_stream[k][0] == ch:
                    found = k
                    break
            if found == -1:
                # 同音/识别差异：按比例在预期位置取时间
                approx = True
                est_idx = min(len(char_stream) - 1, max(local_cursor, int(cursor + (ci / max(1, len(line_chars))) * max(1, len(line_chars) * 1.2))))
                cs, ce = char_stream[est_idx][1], char_stream[est_idx][2]
            else:
                cs, ce = char_stream[found][1], char_stream[found][2]
                local_cursor = found + 1
            matched_indices.append(ci)
            matched_times.append(cs)
        # 映射回原字符串下标
        orig_times = []
        for orig_j in np_idx:
            pos_in_np = np_idx.index(orig_j)
            orig_times.append(matched_times[pos_in_np])
        st = max(prev_end, orig_times[0] - 0.01) if orig_times else prev_end
        last_ce = char_stream[min(len(char_stream) - 1, max(0, local_cursor - 1))][2]
        en = max(st + 0.12, orig_times[-1] + 0.08, last_ce + 0.02)
        if st < 0.05:
            st = max(0.0, st)
        char_starts = chars_from_starts(text, orig_times, np_idx, en)
        # 首词不早于实测发声起点前 20ms
        segs.append(make_seg(i, it, st, en, char_starts, "apiz-align", approx))
        cursor = local_cursor
        prev_end = en

    return {
        "sampleRate": SR,
        "totalVoiceDuration": round(audio_duration, 4),
        "alignMethod": "apiz-align",
        "approximate": any(s["approximate"] for s in segs),
        "segments": segs,
    }


def align_via_apiz(audio_path: Path, items: list[dict], work_dir: Path, yes: bool) -> dict:
    if not yes:
        raise SystemExit("apiz align 为计费接口（火山字幕打轴约 10 积分/分钟，不足 1 分钟按 1 分钟计）。请先告知用户并取得同意后加 --yes。")
    work_dir.mkdir(parents=True, exist_ok=True)
    apiz = find_cli("apiz", [str(Path.home() / ".local/bin/apiz.exe")])
    up_res, _ = run_json([apiz, "upload", str(audio_path), "--json"], timeout=180)
    url = up_res if isinstance(up_res, str) and up_res.startswith("http") else deep_find_url(up_res)
    if not url:
        raise SystemExit(f"apiz upload 未返回可访问 URL：{str(up_res)[:500]}")

    # 对齐文本用原句拼接（空格分隔各行）
    text_arg = " ".join(it["text"] for it in items)
    out_json = work_dir / "apiz_align_raw.json"
    cmd = [apiz, "align", text_arg, "--audio", url, "--mode", "speech", "--output-file", str(out_json), "--wait-timeout", "5m", "--json"]
    try:
        res, raw = run_json(cmd, timeout=420)
    except SystemExit as e:
        # 有些版本不支持 --output-file 已写入或 --json flag，尝试不带 --output-file
        cmd2 = [apiz, "align", text_arg, "--audio", url, "--mode", "speech", "--wait-timeout", "5m"]
        res, raw = run_json(cmd2, timeout=420)
    data = None
    if out_json.exists():
        try:
            data = json.loads(out_json.read_text(encoding="utf-8"))
        except Exception:
            data = None
    if data is None:
        data = res
    (work_dir / "apiz_align_saved.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")

    samples = decode_pcm(audio_path)
    dur = len(samples) / SR
    timing = parse_align_json_to_segments(data, dur, items)
    # 首词能量校正（防止 align 首词偏早）
    for seg in timing["segments"]:
        np_idx = [j for j, c in enumerate(seg["text"]) if not is_punct(c)]
        if np_idx:
            onset = find_speech_onset(samples, seg["startSec"])
            fi = np_idx[0]
            if onset is not None and seg["charStarts"][fi] < onset - 0.10:
                seg["charStarts"][fi] = round(onset - 0.015, 4)
                for k in range(fi + 1, len(seg["charStarts"])):
                    if seg["charStarts"][k] < seg["charStarts"][k - 1]:
                        seg["charStarts"][k] = seg["charStarts"][k - 1]
    return timing


def save_timing(project: Path, timing: dict) -> Path:
    out = project / "work/audio/timing.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(timing, ensure_ascii=False, indent=2), encoding="utf-8")
    return out


def main() -> None:
    ap = argparse.ArgumentParser(description="已有配音与定稿文案对齐，生成 timing.json")
    ap.add_argument("--project-dir", default=".")
    ap.add_argument("--script", required=True, help="文案 JSON（数组）")
    ap.add_argument("--audio", help="已有配音音频路径（默认 public/assets/audio/voice_raw.wav）")
    ap.add_argument("--method", choices=["energy", "apiz", "import"], default="energy")
    ap.add_argument("--align-json", help="--method import 时的对齐 JSON 路径")
    ap.add_argument("--yes", action="store_true", help="确认用户已同意 apiz align 扣费")
    args = ap.parse_args()

    project = Path(args.project_dir).expanduser().resolve()
    script_path = Path(args.script).expanduser().resolve()
    items = load_script(script_path)
    audio_path = Path(args.audio).resolve() if args.audio else project / "public/assets/audio/voice_raw.wav"
    if not audio_path.exists():
        raise SystemExit(f"找不到配音音频：{audio_path}")

    # 保存规范化文案副本，供后续步骤一致使用
    (project / "work").mkdir(parents=True, exist_ok=True)
    (project / "work/script.normalized.json").write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")

    if args.method == "import":
        if not args.align_json:
            raise SystemExit("--method import 需要 --align-json")
        data = json.loads(Path(args.align_json).read_text(encoding="utf-8"))
        # 若已是 timing.json 格式直接复制校验
        if isinstance(data, dict) and isinstance(data.get("segments"), list) and "charStarts" in data["segments"][0]:
            timing = data
        else:
            samples = decode_pcm(audio_path)
            timing = parse_align_json_to_segments(data, len(samples) / SR, items)
    elif args.method == "apiz":
        timing = align_via_apiz(audio_path, items, project / "work/audio", args.yes)
    else:
        samples = decode_pcm(audio_path)
        timing = align_energy(samples, items)

    # 同步一份采样级 48kHz 单声道 voice_raw.wav 到项目音频目录，保证后续 make_audio_mix.py 直接可用
    voice_raw_target = project / "public/assets/audio/voice_raw.wav"
    if audio_path.resolve() != voice_raw_target.resolve():
        samples_for_copy = decode_pcm(audio_path)
        write_wav(voice_raw_target, samples_for_copy)

    out = save_timing(project, timing)
    approx = sum(1 for s in timing["segments"] if s.get("approximate"))
    print(f"对齐完成 → {out}")
    print(f"共 {len(timing['segments'])} 句，语音总长 {timing['totalVoiceDuration']}s，approximate 段 {approx} 个")
    for s in timing["segments"]:
        print(f"  [{s['index']:02d}] {s['startSec']:6.2f}s -> {s['endSec']:6.2f}s  {s['text']}")


if __name__ == "__main__":
    main()
