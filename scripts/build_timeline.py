#!/usr/bin/env python3
"""把定稿文案 + 分场表 + timing.json 编译成 Remotion 的 src/demoData.ts。

硬约束：
1. 所有出场时间（句、词组、口号翻转、换台）一律读 timing.json，禁止手填秒数。
2. 屏幕上大字 tokens 必须来自文案原句，不得编造分场表以外的字。
3. 分场表中的 lineIds 必须按文案顺序无遗漏、无重复覆盖全部台词。
4. 换台过渡发生在下一台开口前的 transitionDuration（默认 0.3s）窗口内，保证下一台首字开口帧画面已就位。
"""
from __future__ import annotations

import argparse
import json
import math
import re
from pathlib import Path

BGS = ["rays_red", "polka_pop", "checker_curtain", "studio_blue", "shelf_wall", "starlight"]
PROPS_DEFAULT = [
    "telephone", "fan", "cassette", "riceCooker", "thermos", "alarmClock", "tv", "camera",
    "sewingMachine", "typewriter", "calculator", "kettle", "gameConsole", "lamp", "iron", "productBox",
]
TRANSITIONS = ["static-roll", "line-collapse", "slide-push", "tuning-flash"]
CARRIERS = ["burst", "chain", "ribbon", "stamp", "flip", "neon"]
ENTRIES = ["slam", "drop", "flap", "type", "swing", "jump", "slide"]


def strip_ws(s: str) -> str:
    return re.sub(r"\s+", "", s)


def auto_tokens(text: str) -> list[str]:
    clean = strip_ws(text)
    n = len(clean)
    if n <= 4:
        return [clean]
    # 平衡 2/3 字切分，避免末尾落单字
    sizes = []
    rem = n
    while rem > 4:
        if rem in (5, 8):
            sizes.append(2)
        else:
            sizes.append(3 if rem % 3 != 0 else 3)
        rem -= sizes[-1]
        # 防御死循环
        if rem < 0:
            sizes.pop()
            rem += 2 if sizes else 2
            break
    if rem > 0:
        sizes.append(rem)
    out = []
    pos = 0
    for sz in sizes:
        out.append(clean[pos : pos + sz])
        pos += sz
    if pos < len(clean):
        out[-1] += clean[pos:]
    return out


def build_line_visuals(items: list[dict], segs: list[dict]) -> dict[int, dict]:
    if len(items) != len(segs):
        raise SystemExit(f"文案句数({len(items)})与 timing 段数({len(segs)})不一致，请重新生成配音。")
    result = {}
    for i, (it, seg) in enumerate(zip(items, segs), 1):
        if strip_ws(seg["text"]) != strip_ws(it["text"]):
            raise SystemExit(f"第 {i} 句文案与配音不一致：\n文案：{it['text']}\n配音：{seg['text']}\n请修改文案后重新配音对齐。")
        text = it["text"]
        char_starts = seg.get("charStarts") or []
        if len(char_starts) != len(text):
            raise SystemExit(f"第 {i} 句 charStarts 长度({len(char_starts)})与字数({len(text)})不符，请重跑对齐。")
        role = it.get("role") or seg.get("role") or "how"
        is_slogan = role == "slogan" or bool(it.get("isSlogan"))

        raw_tokens = it.get("tokens")
        if raw_tokens:
            toks = [strip_ws(str(t)) for t in raw_tokens if strip_ws(str(t))]
            norm_core = lambda s: re.sub(r"[^\w一-龥]", "", s)
            if norm_core("".join(toks)) != norm_core(text):
                raise SystemExit(f"第 {i} 句 tokens 的汉字/字母/数字拼接必须与原句一致（标点可省略，不可改字加字）：{it.get('tokens')} != {text}")
        else:
            toks = auto_tokens(text)

        # 将每个 token 映射回原 text 的下标区间（跳过空白）
        tok_objs = []
        search_from = 0
        prev_start = seg["startSec"]
        line_end = seg["endSec"]
        default_entry = "slam"
        for ti, tok in enumerate(toks):
            positions = []
            cursor = search_from
            for ch in tok:
                while cursor < len(text) and text[cursor].isspace():
                    cursor += 1
                if cursor >= len(text):
                    raise SystemExit(f"第 {i} 句 token 映射越界：{tok}")
                positions.append(cursor)
                cursor += 1
            search_from = positions[-1] + 1
            # 找首个非标点字符作为开口时间
            fp = next((p for p in positions if text[p].strip() and text[p] not in "，。！？；：、,.!?;:"), positions[0])
            t_start = float(char_starts[fp])
            t_start = max(prev_start if ti > 0 else seg["startSec"], t_start)
            tok_objs.append({"text": tok, "startSec": round(t_start, 4), "endSec": round(line_end, 4), "entry": default_entry})
            prev_start = t_start

        # 可选逐词入场方式：item.entryOverrides = {"词": "drop"} 或 line.entry = "slam"
        entry_ov = it.get("entryOverrides") or {}
        for k, t in enumerate(tok_objs):
            clean_key = t["text"].strip("！？!?，,")
            if clean_key in entry_ov:
                cand = entry_ov[clean_key]
            elif isinstance(it.get("entry"), str):
                cand = it["entry"]
            else:
                cand = "slam"
            t["entry"] = cand if cand in ENTRIES else "slam"
            t_end = tok_objs[k + 1]["startSec"] if k + 1 < len(tok_objs) else min(seg["endSec"] + 0.15, 1e9)
            t["endSec"] = round(max(t["startSec"] + 0.05, t_end), 4)

        result[i] = {
            "index": i,
            "id": it["id"],
            "text": text,
            "role": role,
            "startSec": round(seg["startSec"], 4),
            "endSec": round(seg["endSec"], 4),
            "charStarts": char_starts,
            "tokens": tok_objs,
            "isSlogan": is_slogan,
            "pairId": it.get("pairId", ""),
        }
    return result


def auto_group_channels(items: list[dict], line_map: dict[int, dict]) -> list[dict]:
    channels = []
    i = 1
    n = len(items)
    used_props = []

    def next_prop():
        for p in PROPS_DEFAULT:
            if p not in used_props:
                used_props.append(p)
                return p
        return PROPS_DEFAULT[len(used_props) % len(PROPS_DEFAULT)]

    while i <= n:
        role = line_map[i]["role"]
        if role == "opening":
            ids = []
            while i <= n and line_map[i]["role"] == "opening":
                ids.append(i)
                i += 1
            channels.append({"lineNums": ids, "mood": "bright", "prop": next_prop(), "mascotStaticPose": "greet", "sloganBadge": False})
        elif role == "problem":
            ids = [i]
            i += 1
            has_slogan = False
            while i <= n and line_map[i]["role"] == "slogan":
                ids.append(i)
                has_slogan = True
                i += 1
            ch = {
                "lineNums": ids,
                "mood": "qa" if has_slogan else "bright",
                "prop": next_prop(),
                "mascotTroublePose": "trouble1" if len(used_props) % 2 else "trouble2",
                "mascotJoyPose": "happy1" if len(used_props) % 2 else "happy2",
                "mascotStaticPose": "greet",
            }
            channels.append(ch)
        elif role in ("how", "bridge"):
            ids = [i]
            i += 1
            channels.append({"lineNums": ids, "mood": "bright", "prop": next_prop(), "mascotStaticPose": "happy2"})
        else:  # question / cta 收尾放同一台大结局
            ids = []
            while i <= n and line_map[i]["role"] in ("question", "cta"):
                ids.append(i)
                i += 1
            channels.append({"lineNums": ids, "mood": "outro", "prop": "productBox", "mascotStaticPose": "happy1"})
    return channels


def main() -> None:
    ap = argparse.ArgumentParser(description="编译文案+分场表+时间表为 src/demoData.ts")
    ap.add_argument("--project-dir", default=".")
    ap.add_argument("--script", default="", help="文案 JSON（默认用 work/script.normalized.json）")
    ap.add_argument("--storyboard", default="", help="分场表 JSON（默认 <project>/storyboard.json；不存在则自动分组生成草稿）")
    ap.add_argument("--title", default="")
    ap.add_argument("--theme", default="", help="整体视觉方向/默认背景风格")
    ap.add_argument("--font-family", default="", choices=["", "huangyou", "kuaile"])
    ap.add_argument("--slogan-carrier", default="", choices=["", *CARRIERS])
    ap.add_argument("--tail", type=float, default=None, help="纯配乐尾巴秒数（默认 storyboard.tailSeconds 或 4.0）")
    ap.add_argument("--transition-duration", type=float, default=0.3)
    ap.add_argument("--crt-intensity", type=float, default=1.0)
    args = ap.parse_args()

    project = Path(args.project_dir).expanduser().resolve()
    script_path = Path(args.script).resolve() if args.script else project / "work/script.normalized.json"
    raw_script = json.loads(script_path.read_text(encoding="utf-8"))
    if isinstance(raw_script, dict):
        raw_script = raw_script.get("lines") or []
    items = []
    for i, it in enumerate(raw_script, 1):
        row = dict(it) if isinstance(it, dict) else {"text": it}
        row["id"] = str(row.get("id") or f"L{i:02d}")
        row["text"] = str(row["text"]).strip()
        row["role"] = row.get("role") or ("slogan" if row.get("isSlogan") else "how")
        items.append(row)

    timing = json.loads((project / "work/audio/timing.json").read_text(encoding="utf-8"))
    segs = timing["segments"]
    line_map = build_line_visuals(items, segs)

    sb_path = Path(args.storyboard).resolve() if args.storyboard else project / "storyboard.json"
    sb = json.loads(sb_path.read_text(encoding="utf-8")) if sb_path.exists() else {}
    (project / "storyboard.json").write_text(json.dumps(sb, ensure_ascii=False, indent=2), encoding="utf-8") if sb_path.exists() else None

    raw_channels = sb.get("channels")
    if not raw_channels:
        raw_channels = auto_group_channels(items, line_map)
        print("提示：未提供分场表 channels，已按问答 pair 自动分组草稿；正式片建议先确认分场表。")

    # 解析每台的 lineNums（lineIds 优先，其次 lineIndices(0-based)，再其次 lineNums(1-based)，再自动顺序）
    resolved_groups = []
    cursor_line = 1
    id_to_num = {row["id"]: idx for idx, row in enumerate(items, 1)}
    for ch in raw_channels:
        if ch.get("lineIds"):
            nums = [id_to_num[x] for x in ch["lineIds"] if x in id_to_num]
            if len(nums) != len(ch["lineIds"]):
                raise SystemExit(f"分场表 {ch.get('id')} 含未知 lineId：{ch['lineIds']}")
        elif ch.get("lineIndices") is not None:
            nums = [int(x) + 1 for x in ch["lineIndices"]]
        elif ch.get("lineNums"):
            nums = [int(x) for x in ch["lineNums"]]
        else:
            # 按本台长度顺序消费
            cnt = int(ch.get("lineCount", 1))
            nums = list(range(cursor_line, min(len(items), cursor_line + cnt - 1) + 1))
        if not nums:
            raise SystemExit(f"分场表频道 {ch.get('id')} 没有任何台词")
        cursor_line = max(nums) + 1
        resolved_groups.append((ch, sorted(nums)))

    all_nums = [n for _, nums in resolved_groups for n in nums]
    if all_nums != list(range(1, len(items) + 1)):
        raise SystemExit(
            f"分场表必须按顺序、无遗漏、无重复覆盖全部 {len(items)} 句文案。"
            f"当前覆盖序列={all_nums}，缺失={sorted(set(range(1, len(items) + 1)) - set(all_nums))}"
        )

    theme = args.theme or sb.get("theme") or "supermarket"
    font_family = args.font_family or sb.get("fontFamily") or "huangyou"
    slogan_carrier = args.slogan_carrier or sb.get("sloganCarrier") or "burst"
    transition_dur = float(args.transition_duration or sb.get("transitionDuration", 0.3))
    tail = args.tail if args.tail is not None else float(sb.get("tailSeconds", 4.0))
    last_voice_end = max(s["endSec"] for s in segs)
    duration = round(last_voice_end + tail, 3)

    mix_info_path = project / "work/audio/mix_info.json"
    mix_info = json.loads(mix_info_path.read_text(encoding="utf-8")) if mix_info_path.exists() else {}
    master_audio = mix_info.get("masterAudio", "assets/audio/master.wav")
    if mix_info.get("durationSeconds") and abs(float(mix_info["durationSeconds"]) - duration) > 0.02:
        print(f"注意：mix_info 时长 {mix_info['durationSeconds']}s 与本次计算 {duration}s 略有差异；正式渲染前请重跑 make_audio_mix.py 保持一致。")

    transitions_pool = sb.get("transitions") or TRANSITIONS
    channels_out = []
    for ci, (ch, nums) in enumerate(resolved_groups):
        lines = [line_map[n] for n in nums]
        start_sec = 0.0 if ci == 0 else lines[0]["startSec"]
        end_sec = duration if ci + 1 == len(resolved_groups) else line_map[resolved_groups[ci + 1][1][0]]["startSec"]
        slogan_lines = [ln["index"] for ln in lines if ln["isSlogan"]]
        mood = ch.get("mood")
        if not mood:
            mood = "qa" if slogan_lines and any(ln["role"] == "problem" for ln in lines) else ("outro" if any(ln["role"] in ("cta", "question") for ln in lines) else "bright")
        slogan_start = None
        if slogan_lines:
            slogan_start = round(line_map[slogan_lines[0]]["startSec"], 4)

        bg = ch.get("bg") or (sb.get("channelBgs") or {}).get(str(ci + 1)) or theme
        raw_prop_img = ch.get("propImageSrc", "")
        if raw_prop_img and not (project / "public" / raw_prop_img).exists():
            print(f"[提示] {ch.get('id')} 的产品图不存在：{raw_prop_img}，已忽略该贴图（改用代码道具）")
            raw_prop_img = ""
        raw_sticker_img = ch.get("stickerImageSrc", "")
        if raw_sticker_img and not (project / "public" / raw_sticker_img).exists():
            print(f"[提示] {ch.get('id')} 的实物贴图不存在：{raw_sticker_img}，已忽略")
            raw_sticker_img = ""
        trans = ch.get("transitionIn") or transitions_pool[(ci - 1) % len(transitions_pool)]
        carrier = ch.get("sloganCarrier") or slogan_carrier
        ch_trans_dur = float(ch.get("transitionDuration", transition_dur)) if ci > 0 else 0.0
        if ci > 0:
            prev_ch_lines = channels_out[-1]["lines"]
            prev_end = prev_ch_lines[-1]["endSec"]
            gap = start_sec - prev_end
            if gap < ch_trans_dur - 0.01:
                print(f"[警告] {ch['id']} 换台窗口 {ch_trans_dur:.2f}s 大于上一台尾句后的留白 {gap:.2f}s，换台特效会压上一句尾音。请把上一句（通常是口号）pauseAfter 调到 >= {ch_trans_dur + 0.08:.2f}s。")

        channels_out.append({
            "id": str(ch.get("id") or f"CH{ci + 1:02d}"),
            "channelNo": int(ch.get("channelNo", ci + 1)),
            "startSec": round(start_sec, 4),
            "endSec": round(end_sec, 4),
            "mood": mood,
            "bg": bg,
            "prop": ch.get("prop") or "productBox",
            "propImageSrc": raw_prop_img,
            "customSvg": ch.get("customSvg", ""),
            "propNote": ch.get("propNote", ""),
            "propMaterial": ch.get("propMaterial", ""),
            "mascotTroublePose": ch.get("mascotTroublePose", "trouble1"),
            "mascotJoyPose": ch.get("mascotJoyPose", "happy1"),
            "mascotStaticPose": ch.get("mascotStaticPose", "greet"),
            "mascotHeightRatio": float(ch.get("mascotHeightRatio", 0.50 if mood == "outro" else 0.30)),
            "sloganCarrier": carrier,
            "sloganLineIndices": slogan_lines,
            "sloganStartSec": slogan_start,
            "transitionIn": trans,
            "transitionDuration": ch_trans_dur,
            "lines": [
                {k: v for k, v in ln.items() if k != "pairId"}
                for ln in lines
            ],
            "uiLabels": ch.get("uiLabels", []),
            "stickerImageSrc": raw_sticker_img,
            "stickerCorner": ch.get("stickerCorner", "tl"),
            "sloganBadge": ch.get("sloganBadge", True),
        })

    #  mascot 文件检查（只警告不中断，方便先跑无公仔小样测画面）
    mascot_dir_rel = sb.get("mascotDir") or "assets/mascots"
    mascot_dir = project / "public" / mascot_dir_rel
    expected_poses = {ch["mascotTroublePose"] for ch in channels_out} | {ch["mascotJoyPose"] for ch in channels_out} | {ch["mascotStaticPose"] for ch in channels_out}
    missing_poses = sorted(p for p in expected_poses if not (mascot_dir / f"{p}.png").exists())
    if missing_poses:
        print(f"[提示] 以下公仔姿势 PNG 尚未放入 {mascot_dir_rel}/：{missing_poses}（画面将跳过该图层或暂缺该姿势，不伪造公仔）")

    logo_src = sb.get("logoSrc", "")
    if logo_src and not (project / "public" / logo_src).exists():
        print(f"[提示] logo 文件不存在：{logo_src}，已忽略")
        logo_src = ""
    available_mascots = sorted(p.stem for p in mascot_dir.glob("*.png")) if mascot_dir.exists() else []
    props = {
        "title": args.title or sb.get("title") or "九十年代复古电视广告",
        "accountName": sb.get("accountName") or args.title or "",
        "slogan": sb.get("slogan") or "",
        "fps": int(sb.get("fps", 30)),
        "width": 1440,
        "height": 1080,
        "durationSeconds": duration,
        "theme": theme,
        "fontFamily": font_family,
        "sloganCarrier": slogan_carrier,
        "mascotDir": mascot_dir_rel,
        "availableMascots": available_mascots,
        "logoSrc": logo_src,
        "tickerText": sb.get("tickerText", "") if sb.get("showTicker", False) else "",
        "showTicker": bool(sb.get("showTicker", False) and sb.get("tickerText")),
        "showCountdown": bool(sb.get("showCountdown", True)),
        "showStationBadge": bool(sb.get("showStationBadge", True)),
        "stationName": sb.get("stationName") or (sb.get("accountName") or "电视购物"),
        "masterAudio": master_audio,
        "crtIntensity": float(args.crt_intensity),
        "transitionDuration": transition_dur,
        "tvOffDuration": float(sb.get("tvOffDuration", 0.55)),
        "tailSeconds": tail,
        "endCardText": sb.get("endCardText", ""),
        "channels": channels_out,
    }

    out_ts = project / "src/demoData.ts"
    out_ts.parent.mkdir(parents=True, exist_ok=True)
    content = (
        'import type {RetroTvProps} from "./types";\n\n'
        "// 本文件由 scripts/build_timeline.py 自动生成，请勿手改时间字段\n"
        f"export const demoProject: RetroTvProps = {json.dumps(props, ensure_ascii=False, indent=2)};\n"
    )
    out_ts.write_text(content, encoding="utf-8")
    (project / "work/storyboard.resolved.json").write_text(
        json.dumps({"durationSeconds": duration, "channels": channels_out}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"\n时间轴编译完成 → {out_ts}")
    print(f"总时长 {duration:.2f}s（人声尾句 {last_voice_end:.2f}s + 尾巴 {tail:.2f}s），共 {len(channels_out)} 个频道：")
    for ch in channels_out:
        ss = f"{ch['sloganStartSec']:.2f}s" if ch["sloganStartSec"] is not None else "  -  "
        texts = " / ".join(ln["text"] for ln in ch["lines"])
        print(f"  {ch['id']} (CH{ch['channelNo']:02d}) {ch['startSec']:6.2f}s → {ch['endSec']:6.2f}s | 口号翻转 {ss} | {ch['prop']} | {ch['mood']} | {texts}")


if __name__ == "__main__":
    main()
