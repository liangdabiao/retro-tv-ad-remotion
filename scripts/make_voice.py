#!/usr/bin/env python3
"""生成旁白配音（说话，不是唱歌）并输出采样级 voice_raw.wav + 词/字级 timing.json。

Provider：
  edge      免费 edge-tts（默认 zh-CN-YunjianNeural，语速 +28%、音高 +4Hz，逐句合成精确拼接，自带词级边界，零成本推荐先试）
  apiz      apiz speak（Minimax speech-2.8-hd）逐句合成，再用本地能量/onset 精确对齐字时间；需 --yes 确认费用
  dreamina  即梦画布 Seed Audio 全能配音（默认 TVB女声Pro 7597329815800123954，omni-dubbing 整篇一次出，情绪连贯）
            两阶段安全机制：
            1) 不加 --approve-credits：只在独立新画布创建节点并 quote 报价，绝不运行扣费；
            2) 加 --approve-credits N：断点续跑同一节点（job 状态存 work/audio/dreamina_job.json，绝不重复建节点），
               confirm -> run -> 轮询 -> 下载 -> align（energy 免费 或 apiz）。
  外部音频文件也可直接配合 align_voice.py --audio-file 流程（见 SKILL.md）。
"""
from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import math
import os
import shutil
import subprocess
import sys
import time
import urllib.request
import uuid
from array import array
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import align_voice as av  # noqa: E402

SKILL_DIR = Path(__file__).resolve().parents[1]

DEFAULT_DREAMINA_VOICE_ID = "7597329815800123954"  # TVB女声Pro
DEFAULT_DREAMINA_VOICE_NAME = "TVB女声Pro"
DEFAULT_STYLE_DIRECTIVE = "用九十年代电视购物广告的口吻，情绪极度亢奋夸张，语速很快，像在叫卖促销，每句结尾用力上扬"


def deep_find(obj, keys: tuple[str, ...]):
    found = []
    low_keys = tuple(k.lower() for k in keys)

    def walk(x):
        if isinstance(x, dict):
            for k, v in x.items():
                if k.lower() in low_keys:
                    found.append(v)
            for v in x.values():
                walk(v)
        elif isinstance(x, list):
            for v in x:
                walk(v)

    walk(obj)
    return found


def find_string_value(obj, exact_keys: tuple[str, ...]) -> str | None:
    for v in deep_find(obj, exact_keys):
        if isinstance(v, str) and v:
            return v
    return None


def find_uuid_values(obj) -> list[str]:
    import re
    s = json.dumps(obj, ensure_ascii=False)
    return list(dict.fromkeys(re.findall(r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}", s)))


# ---------------- 逐句 TTS -> 精确拼接 ----------------

def trim_silence(samples: array, lead_pad: float = 0.035, tail_pad: float = 0.045) -> tuple[array, float, float]:
    win = int(av.SR * 0.015)
    if len(samples) < win:
        return samples, 0.0, len(samples) / av.SR
    peak = max(abs(x) for x in samples) or 1
    thresh = max(160, int(peak * 0.022))
    first, last = 0, len(samples) - win
    for i in range(0, len(samples) - win, win):
        if max(abs(x) for x in samples[i : i + win]) >= thresh:
            first = i
            break
    for i in range(len(samples) - win, -1, -win):
        if max(abs(x) for x in samples[i : i + win]) >= thresh:
            last = i + win
            break
    start = max(0, first - int(av.SR * lead_pad))
    end = min(len(samples), last + int(av.SR * tail_pad))
    if end <= start:
        return samples, 0.0, len(samples) / av.SR
    return samples[start:end], start / av.SR, end / av.SR


def normalize_voice_gain(samples: array) -> array:
    """峰值与 RMS 归一：保持饱满叫卖声且不破音（目标 RMS ~0.16，峰值 <=0.92）。"""
    if not samples:
        return samples
    rms = math.sqrt(sum(float(x) * float(x) for x in samples) / len(samples)) or 1.0
    peak = max(abs(x) for x in samples) or 1
    factor = min(3.5, (0.155 * 32768) / rms)
    if peak * factor > 0.92 * 32768:
        factor = (0.92 * 32768) / peak
    return array("h", (int(max(-32768, min(32767, x * factor))) for x in samples))


async def synth_edge_one(sem, idx: int, item: dict, voice: str, rate: str, pitch: str, tts_dir: Path):
    import edge_tts
    mp3_path = tts_dir / f"seg-{idx:02d}.mp3"
    v = item.get("voice") or voice
    r = item.get("rate") or rate
    p = item.get("pitch") or pitch
    async with sem:
        for attempt in range(3):
            try:
                comm = edge_tts.Communicate(item["text"], v, rate=r, pitch=p, boundary="WordBoundary")
                bounds = []
                with open(mp3_path, "wb") as f:
                    async for chunk in comm.stream():
                        if chunk["type"] == "audio":
                            f.write(chunk["data"])
                        elif chunk["type"] == "WordBoundary":
                            bounds.append({
                                "text": chunk["text"],
                                "offset": chunk["offset"] / 10_000_000.0,
                                "duration": chunk["duration"] / 10_000_000.0,
                            })
                return idx, mp3_path, bounds
            except Exception as e:  # noqa: BLE001
                print(f"  ! seg-{idx:02d} edge-tts 重试 {attempt + 1}/3: {e}")
                await asyncio.sleep(2 * (attempt + 1))
    raise RuntimeError(f"第 {idx} 句 edge-tts 合成失败")


def char_starts_from_edge_bounds(text: str, bounds: list[dict], trim_start: float, seg_start: float, seg_end: float, pcm: array) -> list[float]:
    """把 edge-tts WordBoundary 映射到原句每个字符的绝对时间，并用发声起点校正首词偏早。"""
    adj = []
    for b in bounds:
        st = seg_start + max(0.0, b["offset"] - trim_start)
        en = seg_start + max(0.0, min(b["offset"] + b["duration"] - trim_start, (seg_end - seg_start)))
        adj.append({"text": b["text"], "start": st, "end": max(st + 0.02, en)})

    char_starts = [0.0] * len(text)
    pos = 0
    last_t = seg_start
    for w in adj:
        wt = w["text"]
        # 忽略纯标点 boundary
        idx = text.find(wt, pos) if wt.strip() else -1
        if idx == -1 and wt.strip():
            clean_w = "".join(c for c in wt if not av.is_punct(c))
            if clean_w:
                idx = text.find(clean_w[0], pos)
                wt = clean_w
        if idx == -1 or idx >= len(text):
            continue
        n = max(1, len(wt))
        for k in range(n):
            if idx + k < len(text):
                char_starts[idx + k] = w["start"] + (w["end"] - w["start"]) * (k / n)
        pos = min(len(text), idx + n)
        last_t = w["end"]
    for i in range(pos, len(text)):
        char_starts[i] = min(seg_end, max(last_t, char_starts[i - 1] if i else seg_start))
    # 未填的 0（除首字符本身在 0 附近）用前一个值补齐
    for i in range(1, len(char_starts)):
        if char_starts[i] <= 0:
            char_starts[i] = char_starts[i - 1]
    for i in range(1, len(char_starts)):
        char_starts[i] = max(char_starts[i], char_starts[i - 1])

    np_idx = [j for j, c in enumerate(text) if not av.is_punct(c)]
    if np_idx:
        fi = np_idx[0]
        onset = av.find_speech_onset(pcm, seg_start)
        if onset is not None and char_starts[fi] < onset - 0.06:
            char_starts[fi] = max(seg_start, onset - 0.015)
        char_starts[fi] = max(char_starts[fi], seg_start + 0.005)
        for k in range(fi + 1, len(char_starts)):
            char_starts[k] = max(char_starts[k], char_starts[k - 1])
    return [round(min(seg_end, max(seg_start, x)), 4) for x in char_starts]


def concat_per_line(project: Path, items: list[dict], pcm_bounds: list[tuple[Path, list[dict]]], default_pause: float, method: str, lead_in: float = 0.25) -> dict:
    tts_out = project / "public/assets/audio/voice_raw.wav"
    full = array("h", [0]) * int(av.SR * max(0.0, lead_in))
    segs = []
    for i, (it, (mp3_path, bounds)) in enumerate(zip(items, pcm_bounds), 1):
        raw = av.decode_pcm(mp3_path)
        pcm, trim_start, _ = trim_silence(raw)
        seg_start = len(full) / av.SR
        full.extend(pcm)
        seg_end = len(full) / av.SR
        role = it.get("role") or ""
        # 跨台边界的行（opening/slogan/how）默认留 0.38s 空隙，容纳 0.3s 换台而不压人声；台内 problem->slogan 紧凑 0.06s
        role_default_pause = 0.38 if role in ("slogan", "opening", "how") else default_pause
        pause = float(it.get("pauseAfter", role_default_pause))
        char_starts = char_starts_from_edge_bounds(it["text"], bounds, trim_start, seg_start, seg_end, pcm)
        segs.append(av.make_seg(i - 1, it, seg_start, seg_end, char_starts, method, False))
        full.extend(array("h", [0]) * int(av.SR * max(0.0, pause)))
    full = normalize_voice_gain(full)
    av.write_wav(tts_out, full)
    timing = {
        "sampleRate": av.SR,
        "totalVoiceDuration": round(len(full) / av.SR, 4),
        "alignMethod": method,
        "approximate": False,
        "segments": segs,
    }
    av.save_timing(project, timing)
    return timing


args_lead_in = 0.25


def run_edge(project: Path, items: list[dict], voice: str, rate: str, pitch: str, pause: float, lead_in: float = 0.25) -> dict:
    tts_dir = project / "work/audio/tts"
    tts_dir.mkdir(parents=True, exist_ok=True)

    async def run_all():
        sem = asyncio.Semaphore(4)
        return await asyncio.gather(*[synth_edge_one(sem, i, it, voice, rate, pitch, tts_dir) for i, it in enumerate(items, 1)])

    results = sorted(asyncio.run(run_all()), key=lambda r: r[0])
    return concat_per_line(project, items, [(mp3, b) for _, mp3, b in results], pause, "edge-boundary", lead_in=lead_in)


def run_apiz(project: Path, items: list[dict], voice: str, model: str, speed: float, pause: float, yes: bool) -> dict:
    if not yes:
        total_chars = sum(len(it["text"]) for it in items)
        raise SystemExit(
            f"[费用确认] apiz speak（{model}）将合成 {len(items)} 句共约 {total_chars} 字。"
            f"请先告知用户并取得同意，再加 --yes 重跑（提示：edge provider 完全免费可先试听节奏）。"
        )
    apiz = av.find_cli("apiz", [str(Path.home() / ".local/bin/apiz.exe")])
    tts_dir = project / "work/audio/tts"
    tts_dir.mkdir(parents=True, exist_ok=True)
    pairs = []
    for i, it in enumerate(items, 1):
        mp3 = tts_dir / f"seg-{i:02d}.mp3"
        v = it.get("voice") or voice
        sp = str(it.get("speed") or speed)
        cmd = [apiz, "speak", it["text"], "--model", model, "--voice", v, "--speed", sp, "--output-file", str(mp3)]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=180, encoding="utf-8", errors="replace")
        err_txt = (proc.stderr or "") + (proc.stdout or "")
        if proc.returncode != 0 or not mp3.exists():
            if "403" in err_txt and ("限制" in err_txt or "limit" in err_txt.lower()):
                raise SystemExit(f"apiz 当日配额已用尽（HTTP 403），停止重试，请改用 --provider edge 或 dreamina：{err_txt[:400]}")
            raise SystemExit(f"apiz speak 第 {i} 句失败：{err_txt[:400]}")
        # apiz speak 不直接给时间戳：用均匀字界 + 能量首词校正，后续 concat_per_line 处理
        pcm_tmp = av.decode_pcm(mp3)
        _, ts, te = trim_silence(pcm_tmp)
        est_dur = max(0.3, te - ts)
        fake_bounds = []
        text = it["text"]
        for j, ch in enumerate(text):
            if not av.is_punct(ch):
                fake_bounds.append({"text": ch, "offset": ts + est_dur * j / max(1, len(text)), "duration": est_dur / max(1, len(text))})
        pairs.append((mp3, fake_bounds))
    # concat_per_line 期望 offset 相对未裁剪 mp3 时间轴，此处 fake_bounds 已用原文件 ts 对齐
    return concat_per_line(project, items, pairs, pause, "apiz-speak+energy")


# ---------------- 即梦 dreamina 画布 TTS ----------------

def dm_cli() -> str:
    p = shutil.which("dreamina-canvas")
    if p:
        return p
    cand = Path.home() / "bin/dreamina-canvas.exe"
    if cand.exists():
        return str(cand)
    raise SystemExit("找不到 dreamina-canvas CLI（默认查找 ~/bin/dreamina-canvas.exe）")


def run_dm(args: list[str], timeout: int = 180) -> tuple[dict, str]:
    exe = dm_cli()
    cmd = [exe, *args, "--format", "json", "--non-interactive"]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, encoding="utf-8", errors="replace")
    raw = (proc.stdout or "").strip()
    try:
        data = json.loads(raw) if raw else {}
    except json.JSONDecodeError:
        data = {}
    if proc.returncode != 0 or (isinstance(data, dict) and data.get("ok") is False):
        raise SystemExit(f"dreamina 命令失败：{' '.join(args[:3])}\nstdout={raw[:600]}\nstderr={(proc.stderr or '')[:600]}")
    return data, raw


def ensure_dedicated_canvas(title: str, project: Path, state_path: Path, state: dict) -> str:
    """为当前视频项目分配独立画布（固定 UUID 幂等），绝不动用户当前画布。"""
    if state.get("projectId"):
        pid = state["projectId"]
        # 确保当前进程后续写入使用这个 pid（用 canvas use 会改用户全局默认，改为每个命令显式传 --project-id）
        return pid
    pid = str(uuid.uuid5(uuid.NAMESPACE_URL, f"retro-tv-ad::{project.as_posix()}"))
    safe_name = f"TVAd_{title[:28]}_{project.name[-16:]}"
    # 尝试创建；若因重跑已存在且报错含存在/duplicate，则直接复用
    exe = dm_cli()
    cmd = [exe, "canvas", "create", safe_name, "--project-id", pid, "--format", "json", "--non-interactive"]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=60, encoding="utf-8", errors="replace")
    raw = (proc.stdout or "") + (proc.stderr or "")
    if proc.returncode != 0 and not any(k in raw.lower() for k in ["already", "exist", "duplicate", "冲突", "已存在"]):
        # 再查询一次确认该 projectId 是否可访问
        chk, _ = run_dm(["canvas", "current"], timeout=30)
        cur_pid = (chk.get("data") or {}).get("currentCanvas", {}).get("canvas", {}).get("projectId")
        if cur_pid != pid:
            raise SystemExit(f"创建独立即梦画布失败：{raw[:500]}")
    state["projectId"] = pid
    state_path.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")
    return pid


def extract_credit_numbers(quote: dict) -> list[tuple[str, float]]:
    out = []

    def walk(x, path=""):
        if isinstance(x, dict):
            for k, v in x.items():
                walk(v, f"{path}.{k}" if path else k)
        elif isinstance(x, list):
            for i, v in enumerate(x):
                walk(v, f"{path}[{i}]")
        elif isinstance(x, (int, float)) and not isinstance(x, bool):
            if any(k in path.lower() for k in ["credit", "amount", "total", "cost", "point", "price"]):
                out.append((path, float(x)))

    walk(quote)
    return out


def download_dreamina_audio(project_id: str, node_id: str, submit_id: str, status_res: dict, out_path: Path) -> Path:
    # 1) 直接在 operation status 里找音频 URL
    def find_audio_url(x) -> str | None:
        if isinstance(x, dict):
            for k, v in x.items():
                if isinstance(v, str) and v.startswith("http") and any(ext in v.lower() for ext in [".mp3", ".wav", ".m4a", ".ogg", ".aac"]):
                    return v
            for v in x.values():
                r = find_audio_url(v)
                if r:
                    return r
        elif isinstance(x, list):
            for v in x:
                r = find_audio_url(v)
                if r:
                    return r
        return None

    url = find_audio_url(status_res)
    if url:
        try:
            out_path.parent.mkdir(parents=True, exist_ok=True)
            urllib.request.urlretrieve(url, out_path)
            if out_path.exists() and out_path.stat().st_size > 1000:
                return out_path
        except Exception:
            pass

    # 2) node show 找资源 ID -> resource download
    show, _ = run_dm(["node", "show", "--node-id", node_id, "--project-id", project_id], timeout=60)
    (out_path.parent / "dreamina_node_show.json").write_text(json.dumps(show, ensure_ascii=False, indent=2), encoding="utf-8")
    url = find_audio_url(show)
    if url:
        try:
            urllib.request.urlretrieve(url, out_path)
            if out_path.exists() and out_path.stat().st_size > 1000:
                return out_path
        except Exception:
            pass

    # 收集资源 ID（优先 resourceId 字段值，再退回 show 中 UUID）
    rids = []
    for v in deep_find(show, ("resourceId", "resource_id")):
        if isinstance(v, str) and v not in rids:
            rids.append(v)
    if not rids:
        for v in find_uuid_values(show.get("data", show)):
            if v not in {project_id, node_id} and v not in rids:
                rids.append(v)
    last_err = ""
    for rid in rids[:6]:
        exe = dm_cli()
        cmd = [exe, "resource", "download", rid, "-o", str(out_path), "--project-id", project_id, "--format", "json", "--non-interactive"]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=180, encoding="utf-8", errors="replace")
        if out_path.exists() and out_path.stat().st_size > 1000:
            return out_path
        # resource download 若 -o 为文件但服务端写成目录内文件名，检查父目录新文件
        candidates = sorted(out_path.parent.glob("*"), key=lambda p: p.stat().st_mtime, reverse=True)
        for c in candidates[:5]:
            if c.is_file() and c.suffix.lower() in {".mp3", ".wav", ".m4a", ".ogg", ".aac"} and c != out_path:
                if time.time() - c.stat().st_mtime < 60:
                    shutil.copy2(c, out_path)
                    return out_path
        last_err = ((proc.stderr or "") + (proc.stdout or ""))[:400]
    raise SystemExit(f"已生成音频但下载失败（不重复扣费，可手动用 dreamina resource download 下载）。最后错误：{last_err}")


def run_dreamina(project: Path, items: list[dict], args) -> dict | None:
    tts_dir = project / "work/audio/tts"
    tts_dir.mkdir(parents=True, exist_ok=True)
    state_path = tts_dir / "dreamina_job.json"

    lines_text = "\n".join(it["text"] for it in items)
    style = args.style_directive if args.style_directive is not None else DEFAULT_STYLE_DIRECTIVE
    prompt = f"{style}：\n{lines_text}" if style else lines_text
    prompt_hash = hashlib.sha256(prompt.encode("utf-8")).hexdigest()[:16]

    state = {}
    if state_path.exists():
        state = json.loads(state_path.read_text(encoding="utf-8"))
        if state.get("promptHash") and state["promptHash"] != prompt_hash:
            raise SystemExit(
                f"检测到文案/音色提示已改变（旧 hash={state['promptHash']}，新={prompt_hash}）。"
                f"为防止误扣费已停止。请确认后先把旧 {state_path} 改名备份，再重新报价。"
            )

    model = args.dm_model or "seed_audio_v1"
    voice_id = args.dm_voice_id or DEFAULT_DREAMINA_VOICE_ID
    scenario = args.dm_scenario or "omni-dubbing"
    node_id = state.get("nodeId")

    # 已下载过且音频存在：直接复用，绝不重跑
    raw_audio = Path(state["audioPath"]) if state.get("audioPath") else tts_dir / "dreamina_full.wav"
    if raw_audio.exists() and raw_audio.stat().st_size > 1000 and state.get("status") == "downloaded":
        print(f"复用已下载的即梦配音（不重新扣费）：{raw_audio}")
        return finalize_full_take(project, items, raw_audio, args)

    project_id = state.get("projectId") or args.project_id
    if not project_id:
        project_id = ensure_dedicated_canvas(args.title or "复古广告", project, state_path, state)
    else:
        state["projectId"] = project_id

    if not node_id:
        # 创建前先做本地 dry-run 校验参数
        create_args = [
            "node", "create", "audio",
            "--model", model, "--mode", "tts", "--scenario", scenario,
            "--prompt", prompt, "--project-id", project_id,
            "--title", f"{args.title or '复古电视广告'}旁白",
        ]
        if args.dm_voice_name:
            create_args += ["--voice-name", args.dm_voice_name]
        elif voice_id:
            create_args += ["--voice-id", voice_id]

        dry_args = list(create_args) + ["--dry-run"]
        dry_res, _ = run_dm(dry_args, timeout=60)
        print("本地参数 dry-run 通过。")

        created, raw_created = run_dm(create_args, timeout=90)
        node_id = (
            find_string_value(created, ("nodeId", "node_id"))
            or None
        )
        if not node_id:
            uuids = find_uuid_values(created.get("data", created))
            # nodeId 通常出现在 data.node.nodeId，find_string_value 已覆盖；兜底报错附原文
            raise SystemExit(f"未能从创建节点响应解析 nodeId，原文：{raw_created[:800]}")
        state.update({"nodeId": node_id, "projectId": project_id, "promptHash": prompt_hash, "prompt": prompt, "model": model, "voiceId": voice_id})
        state_path.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"已在独立画布 {project_id} 创建音频节点 {node_id}（未运行、未扣费）。")

    # 报价
    quote_res, raw_quote = run_dm(["node", "quote", "--node-id", node_id, "--project-id", project_id], timeout=90)
    (tts_dir / "dreamina_quote.json").write_text(json.dumps(quote_res, ensure_ascii=False, indent=2), encoding="utf-8")
    credits = extract_credit_numbers(quote_res)
    print("即梦节点报价（原始 JSON 已存 work/audio/tts/dreamina_quote.json）：")
    print(raw_quote[:1200])
    if credits:
        print("解析到的积分/金额字段候选：", credits[:8])

    if not args.approve_credits:
        print("\n[停在报价阶段] 请把上方积分报价报给用户。用户同意后执行：")
        print(f"  python \"{Path(__file__).resolve()}\" --project-dir \"{project}\" --script \"{args.script}\" "
              f"--provider dreamina --approve-credits <报价积分数> --align {args.align}")
        return None

    # 用户已批准 -> confirm -> run -> 轮询 -> 下载
    approve = int(args.approve_credits)
    confirm_args = ["node", "confirm", "--node-id", node_id, "--project-id", project_id, "--credit-ceiling", str(approve), "--yes"]
    confirm_res, _ = run_dm(confirm_args, timeout=90)
    token = find_string_value(confirm_res, ("creditConfirmationToken", "credit_confirmation_token", "token"))

    run_args = ["node", "run", "--node-id", node_id, "--project-id", project_id, "--yes"]
    if token:
        run_args += ["--credit-token", token]
    submit_id = state.get("submitId") or str(uuid.uuid4())
    state["submitId"] = submit_id
    run_args += ["--submit-id", submit_id]
    run_res, raw_run = run_dm(run_args, timeout=120)
    print("已提交运行：", raw_run[:500])
    real_submit = find_string_value(run_res, ("submitId", "submit_id", "operationRef", "operation_ref")) or submit_id
    state["realSubmitId"] = real_submit
    state_path.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")

    deadline = time.time() + args.timeout
    final_status = {}
    while time.time() < deadline:
        st_res, _ = run_dm(["operation", "status", real_submit, "--project-id", project_id], timeout=60)
        final_status = st_res
        states = [str(v).lower() for v in deep_find(st_res, ("status", "state"))]
        if any(s in {"success", "succeeded", "completed", "done"} for s in states):
            break
        if any(s in {"failed", "canceled", "cancelled", "error"} for s in states):
            raise SystemExit(f"即梦任务失败/取消（未进入成功态）：{json.dumps(st_res, ensure_ascii=False)[:800]}")
        time.sleep(5)
    else:
        raise SystemExit(f"等待超时（{args.timeout}s）。任务可能仍在后台运行，submitId={real_submit}；稍后可用 --resume-status 继续，不要重复创建节点。")

    raw_audio.parent.mkdir(parents=True, exist_ok=True)
    downloaded = download_dreamina_audio(project_id, node_id, real_submit, final_status, raw_audio)
    state["status"] = "downloaded"
    state["audioPath"] = str(downloaded)
    state_path.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"即梦配音下载完成：{downloaded}")
    return finalize_full_take(project, items, downloaded, args)


def finalize_full_take(project: Path, items: list[dict], audio_file: Path, args) -> dict:
    pcm = av.decode_pcm(audio_file)
    voice_raw = project / "public/assets/audio/voice_raw.wav"
    av.write_wav(voice_raw, normalize_voice_gain(pcm))

    if args.align == "apiz":
        timing = av.align_via_apiz(voice_raw, items, project / "work/audio", args.yes)
    else:
        timing = av.align_energy(pcm, items)
    av.save_timing(project, timing)
    (project / "work/script.normalized.json").write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"整段配音已对齐（method={timing.get('alignMethod', 'energy')}）→ work/audio/timing.json")
    return timing


def main() -> None:
    ap = argparse.ArgumentParser(description="旧时代电视广告旁白合成与时间表生成")
    ap.add_argument("--project-dir", default=".")
    ap.add_argument("--script", required=True, help="文案 JSON（数组，每项含 text、可选 role/pauseAfter）")
    ap.add_argument("--provider", choices=["edge", "apiz", "dreamina"], default="edge")
    # edge
    ap.add_argument("--voice", default="zh-CN-YunjianNeural", help="edge 音色默认云健；女声可用 zh-CN-XiaoyiNeural")
    ap.add_argument("--rate", default="+28%", help="edge 语速，默认 +28%%（叫卖快节奏）")
    ap.add_argument("--pitch", default="+4Hz", help="edge 音高微调，默认 +4Hz")
    ap.add_argument("--pause", type=float, default=0.06, help="普通句间基础停顿秒数（紧凑叫卖；口号后自动留 0.38s 供亮场与换台，可用文案项 pauseAfter 覆盖）")
    ap.add_argument("--lead-in", type=float, default=0.25, help="首句前的引子静默秒数（默认 0.25，让舞台先亮再开口）")
    # apiz
    ap.add_argument("--apiz-voice", default="female-yujie", help="apiz speak 音色（female-yujie / female-chengshu / male-qn-jingying 等）")
    ap.add_argument("--apiz-model", default="speech-2.8-hd")
    ap.add_argument("--apiz-speed", type=float, default=1.22)
    # dreamina
    ap.add_argument("--title", default="复古电视广告")
    ap.add_argument("--project-id", default="", help="已存在的专用画布 projectId（省略时自动创建独立画布，不动当前画布）")
    ap.add_argument("--dm-model", default="seed_audio_v1")
    ap.add_argument("--dm-scenario", default="omni-dubbing", choices=["omni-dubbing", "text-reading"])
    ap.add_argument("--dm-voice-id", default=DEFAULT_DREAMINA_VOICE_ID, help=f"默认 TVB女声Pro ({DEFAULT_DREAMINA_VOICE_ID})")
    ap.add_argument("--dm-voice-name", default="", help="音色名称（与 voice-id 二选一，text-reading 模式可用）")
    ap.add_argument("--style-directive", default=None, help="全能配音口吻指令前缀；设为空字符串可关闭")
    ap.add_argument("--approve-credits", type=int, default=0, help="用户批准的最高积分数（不传则只报价不运行）")
    ap.add_argument("--align", choices=["energy", "apiz", "skip"], default="energy", help="整段配音的对齐方式")
    ap.add_argument("--yes", action="store_true", help="确认用户已同意 apiz speak/align 扣费")
    ap.add_argument("--timeout", type=int, default=600)
    args = ap.parse_args()

    project = Path(args.project_dir).expanduser().resolve()
    script_path = Path(args.script).expanduser().resolve()
    items = av.load_script(script_path)
    (project / "work").mkdir(parents=True, exist_ok=True)
    (project / "work/script.normalized.json").write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")

    if args.provider == "edge":
        timing = run_edge(project, items, args.voice, args.rate, args.pitch, args.pause, args.lead_in)
        print_timing(project, timing)
    elif args.provider == "apiz":
        timing = run_apiz(project, items, args.apiz_voice, args.apiz_model, args.apiz_speed, args.pause, args.yes)
        print_timing(project, timing)
    else:
        timing = run_dreamina(project, items, args)
        if timing is not None:
            print_timing(project, timing)


def print_timing(project: Path, timing: dict) -> None:
    print(f"\n配音完成 → {project / 'public/assets/audio/voice_raw.wav'}")
    print(f"语音总长 {timing['totalVoiceDuration']}s，共 {len(timing['segments'])} 句：")
    for s in timing["segments"]:
        print(f"  [{s['index']:02d}] {s['startSec']:6.2f}s -> {s['endSec']:6.2f}s  ({s['role']}) {s['text']}")


if __name__ == "__main__":
    main()
