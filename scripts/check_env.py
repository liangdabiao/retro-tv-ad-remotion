#!/usr/bin/env python3
"""检查旧时代电视广告（程序化 Remotion 生成）所需的本机环境。

只读检查，绝不自动安装或扣费。缺什么打印安装命令，由用户确认后再装。
"""
import argparse
import importlib.util
import json
import os
import shutil
import subprocess
from pathlib import Path


def run_ver(cmd: list[str]) -> str | None:
    exe = shutil.which(cmd[0]) or cmd[0]
    if not Path(exe).exists() and shutil.which(cmd[0]) is None:
        # 允许绝对路径 exe 不在 PATH 的情况
        if not os.path.isfile(cmd[0]):
            return None
    try:
        out = subprocess.run(cmd, capture_output=True, text=True, timeout=20, encoding="utf-8", errors="ignore")
        text = (out.stdout or out.stderr).strip().splitlines()
        return text[0] if text else ("ok" if out.returncode == 0 else None)
    except Exception:
        return None


def find_browsers() -> dict[str, str]:
    candidates = {
        "chrome_win": r"C:/Program Files/Google/Chrome/Application/chrome.exe",
        "chrome_win_x86": r"C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
        "edge_win": r"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
        "edge_win_alt": r"C:/Program Files/Microsoft/Edge/Application/msedge.exe",
        "chrome_mac": "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    }
    found = {k: v for k, v in candidates.items() if os.path.isfile(v)}
    for name in ("google-chrome", "chromium", "chromium-browser", "chrome", "msedge"):
        p = shutil.which(name)
        if p:
            found[name] = p
    return found


def main() -> None:
    ap = argparse.ArgumentParser(description="旧时代电视广告 Skill 环境自检（只读）")
    ap.add_argument("--json", action="store_true", help="输出 JSON")
    args = ap.parse_args()

    apiz_path = Path.home() / ".local/bin/apiz.exe"
    apiz_bin = shutil.which("apiz") or (str(apiz_path) if apiz_path.exists() else "")
    dreamina_path = Path.home() / "bin/dreamina-canvas.exe"
    dreamina_bin = shutil.which("dreamina-canvas") or (str(dreamina_path) if dreamina_path.exists() else "")

    py_modules = {}
    for mod in ("edge_tts", "numpy", "PIL"):
        py_modules[mod] = importlib.util.find_spec(mod) is not None

    checks = {
        "python": {"ok": True, "detail": run_ver(["python", "--version"]) or run_ver(["python3", "--version"])},
        "node": {"ok": bool(run_ver(["node", "--version"])), "detail": run_ver(["node", "--version"]), "install": "安装 Node.js 18+ (https://nodejs.org)"},
        "ffmpeg": {"ok": bool(run_ver(["ffmpeg", "-version"])), "detail": run_ver(["ffmpeg", "-version"]), "install": "winget install Gyan.FFmpeg 或 brew install ffmpeg"},
        "ffprobe": {"ok": bool(run_ver(["ffprobe", "-version"])), "detail": run_ver(["ffprobe", "-version"]), "install": "随 FFmpeg 一起安装"},
        "browser": {"ok": bool(find_browsers()), "detail": find_browsers(), "install": "安装 Chrome 或 Edge（Remotion 也可用自带 Headless Shell）"},
        "python_pkgs": {
            "ok": all(py_modules.values()),
            "detail": py_modules,
            "install": "python -m pip install edge-tts numpy Pillow",
        },
        "apiz_cli": {
            "ok": bool(apiz_bin and run_ver([apiz_bin, "--version"])),
            "detail": run_ver([apiz_bin, "--version"]) if apiz_bin else None,
            "path": apiz_bin,
            "install": "可选：用于 apiz speak / align / 生图；不装也能用 edge-tts + 内置 ImageGen 免费跑通",
        },
        "dreamina_cli": {
            "ok": bool(dreamina_bin and run_ver([dreamina_bin, "version"])),
            "detail": run_ver([dreamina_bin, "version"]) if dreamina_bin else None,
            "path": dreamina_bin,
            "install": "可选：用于即梦 Seed Audio 全能配音（TVB女声Pro）；会消耗即梦积分，须先报价经用户同意",
        },
    }

    # Remotion 渲染所必需的核心项
    core_ok = checks["python"]["ok"] and checks["node"]["ok"] and checks["ffmpeg"]["ok"] and py_modules["numpy"] and py_modules["PIL"]
    result = {"coreReady": core_ok, "checks": checks}

    if args.json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return

    print("=== 旧时代电视广告 · 环境自检 ===")
    for key, item in checks.items():
        mark = "OK  " if item["ok"] else "MISS"
        print(f"[{mark}] {key}: {item['detail']}")
        if not item["ok"] and item.get("install"):
            print(f"       建议安装：{item['install']}")
    print(f"\n核心渲染链路就绪：{core_ok}")
    print("提示：配音可用免费 edge-tts 零成本试跑；即梦 TVB女声Pro / apiz speak / AI 生图均需先向用户确认费用。")
    if not core_ok:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
