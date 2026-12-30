#!/usr/bin/env python3
"""合成复古机械电子 BGM + 换台/口号音效 + 老电视喇叭人声，混成一条采样级对齐的母带 master.wav。

为什么预混成单条 master.wav：Remotion 只需播放一条 <Audio>，口型/大字/口号翻转/换台特效与声音零浏览器多轨漂移。
输出：
  public/assets/audio/voice_tv.wav  老电视喇叭处理后的单声道人声（--clean-voice 时为原声）
  public/assets/audio/bgm.wav       机械电子纯音乐（未混人声）
  public/assets/audio/master.wav    最终混音母带（人声+闪避BGM+音效+关电视收尾）
  work/audio/mix_info.json          durationSeconds 等参数
"""
from __future__ import annotations

import argparse
import json
import math
import subprocess
from pathlib import Path

import numpy as np

SR = 48000


def pcm_to_float(raw_s16: bytes) -> np.ndarray:
    return np.frombuffer(raw_s16, dtype=np.int16).astype(np.float64) / 32768.0


def load_wav_mono(path: Path) -> np.ndarray:
    out = subprocess.check_output(
        ["ffmpeg", "-v", "error", "-i", str(path), "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"],
        timeout=120,
    )
    return pcm_to_float(out)


def save_wav_mono(path: Path, arr: np.ndarray, peak_limit: float = 0.96) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    arr = np.asarray(arr, dtype=np.float64)
    peak = float(np.max(np.abs(arr))) if arr.size else 0.0
    if peak > peak_limit:
        arr = arr * (peak_limit / peak)
    s16 = (np.clip(arr, -1, 1) * 32767).astype(np.int16)
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-f", "s16le", "-ar", str(SR), "-ac", "1", "-i", "-", "-c:a", "pcm_s16le", str(path)],
        input=s16.tobytes(), check=True, timeout=120,
    )


def apply_tv_speaker(voice_raw_path: Path, out_path: Path, strength: float = 1.0) -> None:
    hp = int(160 + 110 * strength)
    lp = int(7000 - 3200 * strength)
    gain_db = 4.0 * strength
    af = (
        f"highpass=f={hp},lowpass=f={lp},"
        f"equalizer=f=1800:t=q:w=1.1:g={gain_db:.2f},"
        f"acompressor=threshold=-16dB:ratio=3.2:attack=4:release=60,alimiter=limit=0.92"
    )
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", str(voice_raw_path), "-af", af, "-ac", "1", "-ar", str(SR), "-c:a", "pcm_s16le", str(out_path)],
        check=True, timeout=120,
    )


# ---------------- 合成音效 ----------------

def tone_sweep(dur: float, f0: float, f1: float, kind: str = "sine", decay: float = 5.0) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    k = (f1 - f0) / max(dur, 1e-4)
    phase = 2 * np.pi * (f0 * t + 0.5 * k * t * t)
    if kind == "square":
        sig = np.sign(np.sin(phase))
    else:
        sig = np.sin(phase)
    env = np.exp(-decay * t) * np.minimum(1.0, t / 0.003)
    return sig * env


def make_sfx_bank() -> dict[str, np.ndarray]:
    rng = np.random.default_rng(1994)
    # 换台雪花静电噪 + 机械咔哒
    n_st = int(0.24 * SR)
    st_noise = rng.normal(0, 0.32, n_st)
    env_st = np.ones(n_st)
    env_st[int(0.13 * SR) :] = np.linspace(1, 0, n_st - int(0.13 * SR)) ** 2
    click = tone_sweep(0.02, 2200, 600, "square", 90) * 0.5
    static_burst = st_noise * env_st
    static_burst[: len(click)] += click

    # 大字落锤（短促低频冲击 + 轻脆拍击）
    slam = tone_sweep(0.11, 150, 48, "sine", 24) * 0.85
    ns = rng.normal(0, 0.3, int(0.04 * SR)) * np.exp(-np.arange(int(0.04 * SR)) / (0.008 * SR))
    slam[: len(ns)] += ns

    # 口号翻转：弹簧 pop + 清亮钟音 + 收银叮
    pop = tone_sweep(0.13, 320, 980, "sine", 20) * 0.55
    t_d = np.arange(int(0.85 * SR)) / SR
    ding = (np.sin(2 * np.pi * 1318.5 * t_d) * np.exp(-5.5 * t_d)
            + 0.65 * np.sin(2 * np.pi * 1975.5 * t_d) * np.exp(-6.5 * t_d)
            + 0.35 * np.sin(2 * np.pi * 2637.0 * t_d) * np.exp(-8 * t_d)) * 0.32
    cash = np.concatenate([
        tone_sweep(0.07, 2480, 2480, "square", 35) * 0.25,
        tone_sweep(0.09, 3120, 3120, "square", 28) * 0.25,
        ding * 0.8,
    ])
    celebrate = np.zeros(max(len(pop), len(cash)))
    celebrate[: len(pop)] += pop
    celebrate[: len(cash)] += cash

    # 关电视：频率塌陷 + 断电咔
    tv_off = tone_sweep(0.34, 900, 38, "sine", 7.5) * 0.75
    tv_sub = tone_sweep(0.28, 620, 30, "square", 9.0) * 0.12
    tv_off[: len(tv_sub)] += tv_sub

    return {"static": static_burst, "slam": slam, "celebrate": celebrate, "tv_off": tv_off}


# ---------------- 复古机械电子 BGM ----------------

def add_note(buf: np.ndarray, start: float, dur: float, freq: float, wave: str = "square", gain: float = 0.15, decay: float = 9.0) -> None:
    i0 = int(round(start * SR))
    n = int(dur * SR)
    if i0 >= len(buf) or n <= 0:
        return
    n = min(n, len(buf) - i0)
    t = np.arange(n) / SR
    ph = 2 * np.pi * freq * t
    if wave == "square":
        sig = (np.sin(ph) + np.sin(3 * ph) / 3 + np.sin(5 * ph) / 5) * 0.85
    elif wave == "bass":
        sig = np.sin(ph) * 0.75 + np.sin(2 * ph) * 0.25
    else:
        sig = np.sin(ph)
    env = (1 - np.exp(-t / 0.004)) * np.exp(-decay * t)
    buf[i0 : i0 + n] += sig * env * gain


def build_bgm_loop(bpm: float = 136.0) -> np.ndarray:
    rng = np.random.default_rng(88)
    beat = 60.0 / bpm
    bars = 8
    total_beats = bars * 4
    n = int(round(total_beats * beat * SR))
    buf = np.zeros(n, dtype=np.float64)

    # 明快复古广告和弦进行（每小节 1 个和弦，2 轮）：C - Am - F - G
    chords = [
        (261.63, [523.25, 659.25, 783.99, 659.25]),  # C
        (220.00, [440.00, 523.25, 659.25, 523.25]),  # Am
        (174.61, [349.23, 440.00, 523.25, 440.00]),  # F
        (196.00, [392.00, 493.88, 587.33, 493.88]),  # G
    ]

    # 鼓组与贝斯与琶音（16 分音符步进网格）
    step_dur = beat / 4.0
    for step in range(total_beats * 4):
        st = step * step_dur
        in_bar = step % 16
        bar_idx = step // 16
        root, arp = chords[bar_idx % 4]
        bar_phase = bar_idx // 4  # 第二轮高八度提亮

        # Kick：每拍底鼓
        if in_bar % 4 == 0:
            n_k = int(0.13 * SR)
            tk = np.arange(n_k) / SR
            f_k = 48 + 95 * np.exp(-tk / 0.025)
            ph_k = 2 * np.pi * np.cumsum(f_k) / SR
            kick = np.sin(ph_k) * np.exp(-tk / 0.055) * 0.48
            i0 = int(round(st * SR))
            if i0 + n_k <= n:
                buf[i0 : i0 + n_k] += kick

        # 机械军鼓：2、4 拍
        if in_bar in (4, 12):
            n_s = int(0.11 * SR)
            ts = np.arange(n_s) / SR
            noise = rng.normal(0, 0.5, n_s) * np.exp(-ts / 0.028)
            body = np.sin(2 * np.pi * 195 * ts) * np.exp(-ts / 0.03) * 0.5
            snare = (noise + body) * 0.38
            i0 = int(round(st * SR))
            if i0 + n_s <= n:
                buf[i0 : i0 + n_s] += snare

        # 16 分机械踩镲
        n_h = int(0.03 * SR)
        th = np.arange(n_h) / SR
        hat = rng.normal(0, 0.5, n_h) * np.exp(-th / 0.008)
        # 简单差分高通
        hat = np.diff(hat, prepend=0) * (0.32 if in_bar % 2 == 1 else 0.16)
        i0 = int(round(st * SR))
        if i0 + n_h <= n:
            buf[i0 : i0 + n_h] += hat

        # 跳动八度贝斯（8 分音符）
        if in_bar % 2 == 0:
            bf = root / 2 * (2 if in_bar % 4 == 2 else 1)
            add_note(buf, st, step_dur * 1.8, bf, "bass", gain=0.28, decay=14)

        # 机械电子琶音（16 分）
        note = arp[(in_bar // 2 + bar_idx) % len(arp)] * (2.0 if bar_phase else 1.0)
        if in_bar % 2 == 1 or bar_phase == 1:
            add_note(buf, st, step_dur * 1.5, note, "square", gain=0.075, decay=26)

    # 循环无缝交叉淡化端点 20ms（消除接缝咔哒）
    fade_n = int(0.02 * SR)
    ramp = np.linspace(0, 1, fade_n)
    buf[:fade_n] *= ramp
    buf[-fade_n:] *= (1 - ramp)
    # 归一循环 RMS 到 0.065
    rms = math.sqrt(float(np.mean(buf * buf))) or 1.0
    buf *= 0.065 / rms
    return buf


def load_storyboard_channels(storyboard_path: Path | None, timing: dict) -> tuple[list[float], list[float], list[float]]:
    """返回 (channelStarts, sloganStarts, allLineStarts) 秒数列表。"""
    segs = timing["segments"]
    all_line_starts = [s["startSec"] for s in segs]
    slogan_starts = [s["startSec"] for s in segs if s.get("role") == "slogan"]
    channel_starts = [0.0]
    if storyboard_path and storyboard_path.exists():
        sb = json.loads(storyboard_path.read_text(encoding="utf-8"))
        by_id = {s.get("id"): s for s in segs}
        for idx, ch in enumerate(sb.get("channels", [])):
            if idx == 0:
                continue
            lids = ch.get("lineIds") or []
            if lids and lids[0] in by_id:
                channel_starts.append(by_id[lids[0]]["startSec"])
            elif ch.get("lineIndices"):
                channel_starts.append(segs[int(ch["lineIndices"][0])]["startSec"])
    if len(channel_starts) == 1:
        # 未提供 storyboard 时按 pairId / role 粗略估计换台点（仅用于音效参考）
        for i, s in enumerate(segs):
            if i > 0 and s.get("role") == "problem":
                channel_starts.append(s["startSec"])
    return sorted(set(round(x, 4) for x in channel_starts)), slogan_starts, all_line_starts


def main() -> None:
    ap = argparse.ArgumentParser(description="合成复古电视广告母带（人声+BGM+换台音效+关电视收尾）")
    ap.add_argument("--project-dir", default=".")
    ap.add_argument("--storyboard", default="", help="storyboard.json 路径（用于换台音效精确对齐）")
    ap.add_argument("--tail-seconds", type=float, default=None, help="最后一句念完后的纯配乐尾巴秒数（默认读 storyboard.tailSeconds 或 4.0）")
    ap.add_argument("--bgm-gain", type=float, default=1.0, help="BGM 整体增益倍率（默认 1.0 已在人声下闪避；嫌吵调 0.5~0.7）")
    ap.add_argument("--bpm", type=float, default=136.0, help="机械电子 BGM 速度（默认 136 BPM）")
    ap.add_argument("--clean-voice", action="store_true", help="不加老电视喇叭频段处理（保持干净人声）")
    ap.add_argument("--speaker-strength", type=float, default=1.0, help="老电视喇叭质感强度 0.5~1.2")
    ap.add_argument("--bgm-file", default="", help="可选：外部机械电子纯音乐路径（AI 音乐生成产物或自备 mp3/wav，循环/裁切铺底并自动闪避人声）")
    args = ap.parse_args()

    project = Path(args.project_dir).expanduser().resolve()
    timing_path = project / "work/audio/timing.json"
    timing = json.loads(timing_path.read_text(encoding="utf-8"))
    sb_path = Path(args.storyboard).resolve() if args.storyboard else project / "storyboard.json"
    sb = json.loads(sb_path.read_text(encoding="utf-8")) if sb_path.exists() else {}
    tail = args.tail_seconds if args.tail_seconds is not None else float(sb.get("tailSeconds", 4.0))

    segs = timing["segments"]
    last_voice_end = max(s["endSec"] for s in segs)
    duration = round(last_voice_end + tail, 3)
    n_total = int(round(duration * SR))

    # 1. 人声（老电视喇叭）
    voice_raw_path = project / "public/assets/audio/voice_raw.wav"
    voice_tv_path = project / "public/assets/audio/voice_tv.wav"
    if args.clean_voice:
        voice = load_wav_mono(voice_raw_path)
        save_wav_mono(voice_tv_path, voice)
    else:
        apply_tv_speaker(voice_raw_path, voice_tv_path, args.speaker_strength)
        voice = load_wav_mono(voice_tv_path)
    # 归一人声 RMS 到约 0.145（叫卖饱满但不削波）
    vrms = math.sqrt(float(np.mean(voice * voice))) or 1.0
    voice *= min(2.0, 0.145 / vrms)

    voice_buf = np.zeros(n_total, dtype=np.float64)
    m = min(n_total, len(voice))
    voice_buf[:m] = voice[:m]

    # 2. BGM 循环铺底 + 人声闪避（句间不突然猛涨，变化平滑）
    if args.bgm_file:
        bgm_path = Path(args.bgm_file).expanduser().resolve()
        raw_bgm = load_wav_mono(bgm_path)
        # 首尾各留 40ms 交叉淡化便于无缝循环
        f_n = min(int(0.04 * SR), len(raw_bgm) // 4)
        if f_n > 0:
            fade = np.linspace(0, 1, f_n)
            raw_bgm[:f_n] *= fade
            raw_bgm[-f_n:] *= (1 - fade)
        loop = raw_bgm
    else:
        loop = build_bgm_loop(args.bpm)
    reps = int(math.ceil(n_total / max(1, len(loop)))) + 1
    bgm = np.tile(loop, reps)[:n_total]
    brms = math.sqrt(float(np.mean(bgm * bgm))) or 1.0
    bgm = bgm * (0.065 / brms) * args.bgm_gain

    # 用控制点包络构建平滑增益（200ms 一帧）
    ctrl_step = int(0.2 * SR)
    n_ctrl = int(math.ceil(n_total / ctrl_step)) + 2
    env_ctrl = np.ones(n_ctrl) * 0.62  # 句间保持 0.62，不猛跳
    # 精确写入每个采样点目标的简化：用逐句区间 mask 后做滑动平均平滑
    duck = np.ones(n_total, dtype=np.float64) * 0.62
    for s in segs:
        a = max(0, int((s["startSec"] - 0.05) * SR))
        b = min(n_total, int((s["endSec"] + 0.05) * SR))
        if b > a:
            duck[a:b] = 0.46
    # 尾巴段抬升到 1.0（纯配乐收尾）
    tail_start = min(n_total, int(last_voice_end * SR))
    duck[tail_start:] = 1.05
    # 平滑窗口 60ms，句间过渡柔和不跳动
    k = int(0.06 * SR)
    kernel = np.ones(k) / k
    duck = np.convolve(np.pad(duck, (k, k), mode="edge"), kernel, mode="same")[k : k + n_total]
    bgm *= duck

    # 关电视收尾：最后 0.55s 内 BGM 在 0.22s 内迅速拉掉，最后留静默断电
    off_start = duration - 0.55
    i_off = int(off_start * SR)
    i_cut = min(n_total, i_off + int(0.22 * SR))
    if i_cut > i_off:
        bgm[i_off:i_cut] *= np.linspace(1.0, 0.0, i_cut - i_off) ** 1.6
    bgm[i_cut:] = 0.0

    # 3. SFX 音效
    bank = make_sfx_bank()
    sfx_buf = np.zeros(n_total, dtype=np.float64)

    def place(sig: np.ndarray, at_sec: float, gain: float):
        i0 = int(round(at_sec * SR))
        if i0 < 0:
            i0 = 0
        if i0 >= n_total:
            return
        n = min(len(sig), n_total - i0)
        sfx_buf[i0 : i0 + n] += sig[:n] * gain

    # 换台静电噪（在画面换台过渡窗口内响起，落在下一句开口前）
    ch_starts, slogan_starts, line_starts = load_storyboard_channels(sb_path if sb_path.exists() else None, timing)
    for cs in ch_starts[1:]:
        place(bank["static"], max(0.0, cs - 0.25), 0.34)
    # 每句首字轻落锤（克制，音量小）
    for ls in line_starts:
        place(bank["slam"], ls, 0.16)
    # 口号翻转庆祝音（口号牌弹出的同一帧）
    for ss in slogan_starts:
        place(bank["celebrate"], ss, 0.55)
    # 开场鼓点一声脆响
    place(bank["celebrate"], ch_starts[0], 0.45)
    # 关电视断电声
    place(bank["tv_off"], off_start, 0.42)

    master = voice_buf + bgm + sfx_buf
    # 结尾 0.06s 淡零防爆音
    fade_end = int(0.06 * SR)
    master[-fade_end:] *= np.linspace(1, 0, fade_end)

    audio_dir = project / "public/assets/audio"
    save_wav_mono(audio_dir / "bgm.wav", bgm)
    save_wav_mono(audio_dir / "master.wav", master, peak_limit=0.96)

    # 母带时长回读校验
    info = {
        "durationSeconds": duration,
        "tailSeconds": tail,
        "lastVoiceEndSec": round(last_voice_end, 4),
        "masterAudio": "assets/audio/master.wav",
        "voiceAudio": "assets/audio/voice_tv.wav",
        "bgmAudio": "assets/audio/bgm.wav",
        "bgmGain": args.bgm_gain,
        "speakerEffect": not args.clean_voice,
        "bpm": args.bpm,
        "channelSwitchTimes": ch_starts,
        "sloganFlipTimes": slogan_starts,
    }
    (project / "work/audio/mix_info.json").write_text(json.dumps(info, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"母带完成：{audio_dir / 'master.wav'}（{duration:.3f}s，人声尾句结束于 {last_voice_end:.2f}s，纯配乐尾巴 {tail:.2f}s）")


if __name__ == "__main__":
    main()
