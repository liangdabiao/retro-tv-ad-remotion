#!/usr/bin/env python3
"""创建自包含的 Retro TV Ad Remotion 项目脚手架。

从本 skill 复制 Remotion 模板、字体、CRT 噪点贴图；不依赖任何兄弟 skill。
"""
import argparse
import json
import os
import shutil
import subprocess
from datetime import datetime
from pathlib import Path

SKILL_DIR = Path(__file__).resolve().parents[1]
TEMPLATE_DIR = SKILL_DIR / "templates/remotion-project"


def copy_tree(src: Path, dst: Path) -> None:
    for item in src.rglob("*"):
        rel = item.relative_to(src)
        if "node_modules" in rel.parts or "renders" in rel.parts and item.suffix.lower() in {".mp4", ".png", ".jpg"}:
            continue
        target = dst / rel
        if item.is_dir():
            target.mkdir(parents=True, exist_ok=True)
        else:
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(item, target)


def main() -> None:
    ap = argparse.ArgumentParser(description="创建旧时代电视广告 Remotion 项目")
    ap.add_argument("--project-dir", required=True, help="项目目录（不存在则创建；建议 日期_项目名）")
    ap.add_argument("--title", default="九十年代复古电视广告")
    ap.add_argument("--account-name", default="")
    ap.add_argument("--slogan", default="")
    ap.add_argument("--force", action="store_true", help="目录非空时覆盖模板文件（不覆盖 work/ 与 public/assets/mascots）")
    ap.add_argument("--install", action="store_true", help="自动运行 npm install")
    args = ap.parse_args()

    project = Path(args.project_dir).expanduser().resolve()
    if project.exists() and any(project.iterdir()) and not args.force:
        raise SystemExit(f"{project} 已存在且非空。加 --force 覆盖模板文件（work/ 与用户素材会保留）。")
    project.mkdir(parents=True, exist_ok=True)
    copy_tree(TEMPLATE_DIR, project)

    # 字体与 CRT 噪点贴图
    for sub in ("fonts", "crt"):
        src_dir = SKILL_DIR / "assets" / sub
        dst_dir = project / "public/assets" / sub
        dst_dir.mkdir(parents=True, exist_ok=True)
        for f in src_dir.iterdir():
            if f.is_file() and f.suffix.lower() != ".md" and not f.name.endswith(".txt"):
                shutil.copy2(f, dst_dir / f.name)

    for rel in ("public/assets/audio", "public/assets/mascots", "public/assets/logos", "public/assets/cutouts",
                "work/assets", "work/audio", "work/plan", "work/qc", "renders"):
        (project / rel).mkdir(parents=True, exist_ok=True)

    manifest = {
        "title": args.title,
        "accountName": args.account_name,
        "slogan": args.slogan,
        "createdAt": datetime.now().isoformat(timespec="seconds"),
        "fps": 30,
        "aspectRatio": "4:3",
        "width": 1440,
        "height": 1080,
    }
    (project / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"脚手架完成：{project}")
    if args.install:
        npm = "npm.cmd" if os.name == "nt" else "npm"
        subprocess.run([npm, "install", "--no-audit", "--no-fund"], cwd=str(project), check=True)
        print("npm install 完成。")
    else:
        print(f"下一步：cd {project} && npm install")


if __name__ == "__main__":
    main()
