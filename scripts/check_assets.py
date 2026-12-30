#!/usr/bin/env python3
"""检查公仔透明 PNG 与品牌 Logo 文件质量，并生成公仔姿势总览图。

只检查、汇报问题与修改建议，绝不擅自重新生成或扣费。
"""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

POSE_LABELS = {
    "greet": "打招呼 greet",
    "trouble1": "烦恼1 trouble1",
    "trouble2": "烦恼2 trouble2",
    "happy1": "开心1 happy1",
    "happy2": "开心2 happy2",
}


def inspect_png(p: Path) -> dict:
    info = {"file": p.name, "ok": True, "warnings": []}
    try:
        im = Image.open(p).convert("RGBA")
    except Exception as e:
        return {"file": p.name, "ok": False, "warnings": [f"无法读取图片：{e}"]}
    w, h = im.size
    info["size"] = [w, h]
    if w < 512 or h < 512:
        info["warnings"].append(f"分辨率偏小 {w}x{h}（建议 >=1024）")
    alpha = im.getchannel("A")
    amin, amax = alpha.getextrema()
    if amin == 255:
        info["warnings"].append("没有透明通道（背景非透明）；公仔需要原生透明底 PNG，不要用白底图")
    else:
        # 四角 alpha 检查
        corners = [alpha.getpixel((2, 2)), alpha.getpixel((w - 3, 2)), alpha.getpixel((2, h - 3)), alpha.getpixel((w - 3, h - 3))]
        info["cornerAlpha"] = corners
        if max(corners) > 30:
            info["warnings"].append(f"四角 alpha 不为 0（{corners}），背景可能没抠干净")
        bbox = alpha.getbbox()
        if bbox:
            bx0, by0, bx1, by1 = bbox
            info["bbox"] = bbox
            if bx0 <= 2 or by0 <= 2 or bx1 >= w - 2:
                info["warnings"].append(f"公仔主体紧贴画布边缘（bbox={bbox}），疑似被裁切（头发/手/脚被切）")
    # 占比检查（公仔太小或太空）
    bbox = alpha.getbbox()
    if bbox:
        ratio_h = (bbox[3] - bbox[1]) / h
        info["subjectHeightRatio"] = round(ratio_h, 3)
        if ratio_h < 0.55:
            info["warnings"].append(f"公仔在画面里太小（高度仅占 {ratio_h:.0%}），留白过多")
    return info


def make_sheet(items: list[tuple[str, Path]], out_path: Path) -> None:
    cols = min(5, max(1, len(items)))
    rows = (len(items) + cols - 1) // cols
    cell_w, cell_h = 340, 430
    sheet = Image.new("RGB", (cols * cell_w, rows * cell_h), (232, 230, 224))
    draw = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/msyh.ttc", 20)
    except Exception:
        font = ImageFont.load_default()

    for idx, (label, p) in enumerate(items):
        cx, cy = (idx % cols) * cell_w, (idx // cols) * cell_h
        # 棋盘格底，便于看出透明与边缘杂色
        for yy in range(0, cell_h - 50, 20):
            for xx in range(0, cell_w, 20):
                if (xx // 20 + yy // 20) % 2 == 0:
                    draw.rectangle([cx + xx, cy + yy + 40, cx + xx + 19, cy + yy + 59], fill=(205, 205, 210))
        if p.exists():
            im = Image.open(p).convert("RGBA")
            im.thumbnail((cell_w - 24, cell_h - 70))
            sheet.paste(im, (cx + (cell_w - im.width) // 2, cy + 46 + (cell_h - 60 - im.height)), im)
        else:
            draw.text((cx + 20, cy + 180), "MISSING", fill=(200, 40, 40), font=font)
        draw.rectangle([cx, cy, cx + cell_w, cy + 38], fill=(30, 34, 44))
        draw.text((cx + 10, cy + 7), label, fill=(255, 230, 120), font=font)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, quality=90)


def main() -> None:
    ap = argparse.ArgumentParser(description="检查公仔与 Logo 素材并生成总览图")
    ap.add_argument("--project-dir", default=".")
    ap.add_argument("--mascot-dir", default="", help="相对 public/ 的公仔目录（默认 assets/mascots）")
    ap.add_argument("--strict", action="store_true", help="缺姿势 PNG 时返回非零退出码")
    args = ap.parse_args()

    project = Path(args.project_dir).expanduser().resolve()
    mdir_rel = args.mascot_dir or "assets/mascots"
    mdir = project / "public" / mdir_rel
    sb_path = project / "storyboard.json"
    sb = json.loads(sb_path.read_text(encoding="utf-8")) if sb_path.exists() else {}
    if sb.get("mascotDir") and not args.mascot_dir:
        mdir = project / "public" / sb["mascotDir"]

    wanted = ["greet", "trouble1", "trouble2", "happy1", "happy2"]
    items = [(POSE_LABELS[k], mdir / f"{k}.png") for k in wanted]
    # 也展示目录里额外命名的姿势 png
    if mdir.exists():
        for extra in sorted(mdir.glob("*.png")):
            if extra.stem not in wanted:
                items.append((extra.stem, extra))

    report = []
    sheet_items = []
    for label, p in items:
        sheet_items.append((label, p))
        if p.exists():
            r = inspect_png(p)
        else:
            r = {"file": p.name, "ok": False, "warnings": ["文件不存在"]}
        r["label"] = label
        report.append(r)

    sheet_path = project / "work/assets/mascot_sheet.jpg"
    make_sheet(sheet_items, sheet_path)

    logo_dir = project / "public/assets/logos"
    logos = sorted(p.name for p in logo_dir.iterdir() if p.is_file()) if logo_dir.exists() else []

    missing = [r["file"] for r in report if not r.get("size")]
    print(f"公仔目录：{mdir}")
    for r in report:
        status = "OK" if not r["warnings"] else "WARN"
        print(f"  [{status}] {r['label']} {r.get('size', '')} -> {'；'.join(r['warnings']) if r['warnings'] else '通过'}")
    print(f"Logo 目录文件：{logos if logos else '（无；需要品牌 logo 时请用官方彩色文件放入 public/assets/logos）'}")
    print(f"公仔总览图 → {sheet_path}（请用 ViewImage 查看，肉眼核对：只有两只手、脸一致、没裁切）")

    (project / "work/assets/asset_report.json").write_text(
        json.dumps({"mascots": report, "missing": missing, "logos": logos, "sheet": str(sheet_path)}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    if args.strict and missing:
        raise SystemExit(2)


if __name__ == "__main__":
    main()
