# 项目接手说明（给在本目录工作的 Agent）

本目录是一个**已渲染验证通过的 90 年代复古电视购物广告 Remotion 工程**。时间完全由 `useCurrentFrame()` 推导（纯函数画面），不要用 CSS 动画或 `Math.random()`。

## 重要规则

1. **`src/demoData.ts` 由 Python 脚本自动生成，禁止手改时间字段。**
   改文案/时间 → 改 `narration.json` 并重跑配音或对齐；改画面排布 → 改 `storyboard.json`；然后重跑：
   ```bash
   python <skill>/scripts/build_timeline.py --project-dir .
   python <skill>/scripts/make_audio_mix.py --project-dir .
   ```
2. **音频只播一条母带**：`public/assets/audio/master.wav`（48kHz 单声道，含人声喇叭 EQ、闪避 BGM、换台音效、4s 配乐尾巴与关电视断电声）。不要再在 React 里叠多个 `<Audio>`（多轨在浏览器里会漂移）。
3. **字与素材安全**：
   - 大字文案只放原句 `tokens`；不要在组件里私自往画面加宣传字。
   - 所有图片引用用 `staticFile(...)`，且必须确认文件在 `public/` 下真实存在（不存在的 PNG 会让 Remotion 渲染崩溃）。
   - 公仔绝不 `scaleX(-1)` 镜像；缺姿势宁可不渲染也不要渲染不存在的文件。
4. **字体加载**：`src/theme.ts` 用 `delayRender`/`continueRender` + `FontFace` 从 `public/assets/fonts/` 加载 4 款内置字体，不要换成在线 Google Fonts URL（离线/无网会卡死渲染）。
5. **渲染用本机 Chrome**：加 `--browser-executable="C:/Program Files/Google/Chrome/Application/chrome.exe"`（若 Chrome 在别处用 `check_env.py` 查到的路径），避免下载 Headless Shell。

## 常用命令

```bash
npm run typecheck                                              # tsc --noEmit
npm run showcase                                               # 道具总览 renders/props-joy.png
npx remotion still src/index.ts RetroTvAd4x3 renders/f.png --frame=90 --browser-executable="..."
npx remotion render src/index.ts RetroTvAd4x3 renders/sample_7s.mp4 --frames=0-209 --browser-executable="..."
npm run render                                                 # renders/video_4x3.mp4 全片
```

可选 Composition（都在 `src/Root.tsx`）：
- `RetroTvAd4x3`：1440×1080 30fps（默认主交付）
- `RetroTvAd16x9`：1920×1080 30fps
- `RetroTvAd9x16`：1080×1920 30fps（竖屏大字槽位自动收窄）
- `PropShowcase`：1600×1200，用于渲染 16 件道具总览图

## 源文件职责

| 文件 | 职责 |
|---|---|
| `src/types.ts` | `RetroTvProps` / `ChannelSpec` / `LineVisual` / `WordToken` 类型（`RetroTvProps` 是 `type` 别名以兼容 Remotion `Record<string, unknown>`） |
| `src/theme.ts` | 字体 `FontFace` 加载、7 套配色 `palettes` |
| `src/shared.ts` | 帧换算、`mulberry32` 确定性随机 `seeded`、弹簧曲线、文字宽度估算与字号自适应 |
| `src/BigWords.tsx` | 3D 圆角立体大字：预排槽位双行布局、多层描边/厚度/渐变/色散、7 种入场动效与最大缩放安全保护 |
| `src/SloganBadge.tsx` | 6 种口号牌载体：爆炸贴/铁链吊牌/绶带/印章/翻牌/霓虹，文字自适应牌宽 |
| `src/Backgrounds.tsx` | 6 类复古背景 + 圆台底座；`moodProgress` 控制问答闷→亮颜色插值与压暗层撤除 |
| `src/propsLibrary.tsx` | 16 件精细老物件 SVG（内部无文字），`PROP_ARCHETYPES` 列表 |
| `src/PropsStage.tsx` | 左侧道具舞台：代码道具 / `propImageSrc` 相框 / `customSvg` |
| `src/Mascot.tsx` | 公仔 `<Img>` 层：姿势检查、呼吸/开心小跳/姿势切换弹入、脚底投影，不镜像 |
| `src/ChannelScene.tsx` | 单台组装：背景→台子→道具→公仔→礼花/口号牌或大字→可选白边贴图；口号开口 4 帧亮场过渡 |
| `src/ChannelTransition.tsx` | 4 种 0.3s 换台效果（同时渲染新旧两台） |
| `src/CrtOverlay.tsx` | 扫描线、噪点贴图、暗角、显像管圆角、台标、换台 `CH NN` OSD、VCR `PLAY SP MM:SS` 时间码、可选底部滚动热线 |
| `src/RetroTvVideo.tsx` | 顶层合成：单条母带 `<Audio>`、频道切换调度、结尾关电视（压扁→亮线→光点熄灭→黑场） |
