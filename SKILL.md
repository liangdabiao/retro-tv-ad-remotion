---
name: retro-tv-ad-remotion
description: 制作九十年代/千禧年复古电视购物整活广告短视频（4:3 主画幅、30fps、CRT 老电视质感、立体圆角大字、问答翻转、换台式转场、搪胶公仔、精细老物件道具、亢奋播音腔旁白）。核心是创意文案：短句朗朗上口、剧情整活、逐镜独立分镜，不套机械重复口号模板。当用户要求做“复古电视广告 / 电视购物整活 / 九十年代广告 / 千禧年广告 / 阿真式复古广告 / 老电视促销广告 / 用代码生成复古广告视频”时使用。程序化 Remotion 渲染而非视频生成模型；支持 edge-tts（免费）、apiz speak、即梦 Seed Audio（TVB女声Pro 全能配音）及用户外部配音。
agent_created: true
---

# 旧时代复古电视购物整活广告（程序化生成）

用 Remotion + React/SVG 按时间逐帧确定渲染，再用一条预混母带合成带声成片。不走文生视频/图生视频模型。

`<skill>` 指本 SKILL.md 所在目录的绝对路径。

## 输出规格

| 项 | 默认与可选 |
|---|---|
| 主画幅 | 4:3 `1440×1080` 30fps（Composition `RetroTvAd4x3`） |
| 其他画幅 | `RetroTvAd16x9`（1920×1080）、`RetroTvAd9x16`（1080×1920），重排大字槽位与安全区 |
| 时长 | 文案 12–18 句短句（70–100 字，每句 3–8 字为主）约 16–22s 人声 + 默认 `4s` 配乐尾巴 + `0.55s` 关电视收尾 |
| 配音路线 | `edge`（免费 edge-tts 云健，默认先试）/ `apiz`（Minimax 说话，计费）/ `dreamina`（TVB女声Pro 全能配音，计费）/ 用户音频 + 本地免费对齐 |
| 音频母带 | Python 混成单条 48kHz 单声道 `master.wav`：喇叭感 EQ/压缩 + 机械电子 BGM 人声闪避 + 换台静电/口号重锤 + 4s 尾巴 + 断电声 |
| 公仔 | 原生透明底 PNG（禁抠像残留），≥5 姿势（`greet` / `trouble1` `trouble2` / `happy1` `happy2`），**绝不水平镜像** |

## 铁律（0 号为创意核心，1–7 为执行护栏）

0. **创意文案是核心，禁止机械填空（最高优先级）**：
   - **前 3 句必须说清「这是谁 + 是什么产品 + 给谁用」**：产品名、品类、获取方式（如「复古广告 Skill，开源放 GitHub！」）必须有人声明确念出；只靠画面卡片或网址暗示不算交代。禁止整条片子只讲剧情梗、听完仍不知道卖什么。
   - **主口号点 2–3 次，不能 0 次也不能刷 4 次**：开场点一次立调子、收尾点一次收记忆（中间可用对仗三连与剧情承接）；严禁「X 不够 Y？＋同口号」连发 4 组，也严禁写完整条片子口号一次不出现。
   - **少朗读、朗朗上口**：全片朗读控制在 70–100 字、12–18 句，单句 3–8 字为主，短促对仗（如「字自己砸！台自己换！声自己嗨！」）；禁长句书面语、禁一段话塞进一个词槽。
   - **分镜跟文案走，不套同一骨架**：剧情整活模式每段一镜，构图/特效/配色/字号节奏逐镜变化（紧急插播→左右对比→卡片翻转→三连快切→价格暴击→人物举牌→链接收尾），不要每条片子都长成「中间两槽大字＋左下道具＋圆台」。
   - **先交创意脚本再开工**：提案第一页写清「创意角度＋逐句脚本＋逐镜画面」，用户认可文案后才配音打轴。示范见 `references/copy-and-storyboard.md` 第 0 节。

1. **文案与配音时间唯一真相**：配音后不改文案字词。换配音或改文案必须重跑 `make_voice.py`（或 `align_voice.py`）与 `build_timeline.py`。大字槽位预先排布，每个词在自身开口帧才入场；换台发生在下一台开口前的 `0.3s` 窗口内，**换台特效不许压上一句尾音**（跨台句默认 `pauseAfter=0.38s`）。
2. **大字只放文案原句**：`tokens` 拼接后的汉字/字母/数字必须与原句完全一致（可省略标点，禁止加字漏字），靠 `build_timeline.py` 强制校验。台标、倒计时、热线等界面文字先写进分场表给用户看，确认后才开。
3. **计费先报价，重做先审批**：任何花积分/扣费的生成（即梦配音、apiz speak/align/generate），先报预计费用、拿到用户明确同意再提交。自查发现瑕疵（脸崩、姿势不对、构图偏、字色不喜欢）**只汇报问题 + 修改建议**，不擅自重跑扣费；局部修改“只改用户说的那处”。平台“AI生成”水印/角标不算缺陷，不去水印、不因此重出。
4. **即梦专用画布护栏**：用 `make_voice.py --provider dreamina`，自动建独立画布 `TVAd_*`（固定 UUID 幂等），**绝不写入用户当前画布**。不加 `--approve-credits` 时只 `quote` 报价不运行；状态落盘 `work/audio/dreamina_job.json`（含 `promptHash` 与 `nodeId`），批准后用同一节点续跑。
5. **视觉硬指标**：立体胖圆大字（圆角描边无尖刺、粗外轮廓 + 多层 3D 厚度 + 渐变字面 + 轻色散），字不出画、不折行压脸、不碰顶部时间码；一问一答同帧翻转（闷→亮、公仔烦→开心、庆祝礼花、口号牌物理入场）；4 种换台轮换（约 0.3s）；整片 CRT 层（软焦、红蓝轻错位、扫描线、噪点、暗角、显像管圆角、VCR 时间码）但字必须清楚；道具必须有材质/明暗/厚度/投影/内外描边与零件，道具代码**内部不写字**。
6. **公仔与 Logo 真实性**：Logo 用用户给的官方彩色文件（存 `public/assets/logos/`），不凭印象重画。公仔原生透明 PNG（优先 WorkBuddy `ImageGen` `background:"transparent"`），脚底落在舞台/地面正中，不镜像、不挡大字、不往四角圆角安全区塞东西。
7. **阶段验收门**：小样（前 7 秒 ≥3 台 ≥2 次换台）和全片未经用户确认前，不进入下一阶段扣费生成；第 7 步装饰默认关闭，用户明确要才加。

## 七步流程

### 第 0 步：环境自检与脚手架（免费）

```bash
python <skill>/scripts/check_env.py
python <skill>/scripts/scaffold_retro_tv_project.py \
  --project-dir <项目目录，如 ./2026-12-30_复古广告> \
  --title "<品牌/账号名>" --account-name "<账号名>" --slogan "<主口号>" --install
```

- `check_env.py` 只读检查 node/ffmpeg/Chrome（本机 Chrome/Edge 用 `--browser-executable` 传入，免下载 Headless Shell）/Python 包/apiz/即梦 CLI。
- 工程目录已就绪后先读 `<project>/PROJECT_BRIEF.md`（若脚手架未复制则从 `<skill>/templates/remotion-project/PROJECT_BRIEF.md` 复制到项目根）。

### 第 1 步：创意文案与口号（人工确认门 A，本 skill 的核心）

**先写创意，再谈画面**。此时不写代码、不生图，先给用户可读的脚本提案：

1. **先定叙事角度**（给 2–3 个差别明显的剧情骨架，而不是先给配色）：
   - **剧情整活（默认推荐）**：第一句先报商品名，再用人声喊口号，然后用荒诞小故事串全片，有人物、有反差、有转折。例：「大湾区梁工 Skill！开源复古广告！」→「昨天不会剪，今天做八条」→「大湾区梁工 Skill，开源复古广告！」→「字自己砸/台自己换/声自己嗨」→「不要钱」→「热线打爆、台长求饶」→「点个星，开源复古广告！」。
   - **经典问答复诵**：仅在用户明确要洗脑复诵时用；同口号出现 2–3 次，其余用对仗短句或反差变化承接。
2. **商品名称与品类必须由人声念出**：前 3 句内点名「商品名 + 是什么 + 怎么拿到」，全片至少 2 次出现商品名；只放台标/网址/画面卡片不算交代。
3. **5 个 2–4 字口号备选**（顺口、像叫卖、能喊得响；**口号应概括商品核心卖点**，如「开源复古广告」，而不是空泛情绪词）；**主口号全片点 2–3 次**（开场 + 商品亮相 + 收尾最稳），不是每问必复，也不能一次不喊。
4. **12–18 句短句脚本**（70–100 字，单句 3–8 字为主）：开场亮相 → 剧情/痛点推进 → 对仗三连或反差爆点 → 价格/利益暴击 → 短促催促 + CTA。每句都要能一口气念完、听得清、有节奏；**同一结构最多连着用 2 次**。
5. **逐镜画面一句话**：每段配一句「这一镜画什么、构图怎么变」，让文案和分镜一起过审。

用户拍板后写 `<project>/narration.json`（数组，字段见 `references/copy-and-storyboard.md`）：每项 `{"id":"L01","text":"…","role":"opening|problem|slogan|how|question|cta","pauseAfter":0.38}`。配音后朗读字数与句数即锁定，不在配音后塞长句。

### 第 2 步：旁白、打轴与母带混音

**路线 A：免费先试（推荐做小样验证节奏）**
```bash
python <skill>/scripts/make_voice.py --project-dir <project> --script <project>/narration.json --provider edge
```

**路线 B：即梦 TVB女声Pro 全能配音（首选质感，计费）**
```bash
# 1) 只建独立画布节点并报价，不运行不扣费
python <skill>/scripts/make_voice.py --project-dir <project> --script <project>/narration.json --provider dreamina --title "<品牌>"
# 2) 把报价积分报给用户；用户明确同意后带上批准的积分上限续跑同一节点
python <skill>/scripts/make_voice.py --project-dir <project> --script <project>/narration.json --provider dreamina --approve-credits <用户批准积分> --align energy
```

**路线 C：apiz speak（计费，需 `--yes` 或 `--approve-credits`）**
```bash
python <skill>/scripts/make_voice.py --project-dir <project> --script <project>/narration.json --provider apiz --yes
```

**路线 D：用户自备配音 / 外部音频对齐**
```bash
python <skill>/scripts/align_voice.py --project-dir <project> --script <project>/narration.json --audio <外部音频.mp3/wav> --method energy
# 字级更细可选 --method apiz --yes（约 10 积分/分钟，先报用户同意）
```

**混母带（本地免费）**：核对 `work/audio/timing.json` 无吞字/重句（对照文案原文，`charStarts` 已做首词能量校正防偏早）后：
```bash
python <skill>/scripts/make_audio_mix.py --project-dir <project>
# 若用户嫌配乐存在感强：加 --bgm-gain 0.6；不加喇叭感：--clean-voice；外部 BGM：--bgm-file xxx.mp3
```
注意：换配音后须先 `build_timeline.py` 再 `make_audio_mix.py`（换台静电音效读取分场表时间），或改完分场表后两个各重跑一次。

### 第 3 步：公仔与 Logo（先报价审批门 B）

- **公仔**：先出 `greet` 基准透明图（给原形象参考图，Q 版立体搪胶质感、原生透明底、只两只手、全身不裁切），确认后再把「原形象图 + 已确认的 greet 图」一起作为参考生成 `trouble1`、`trouble2`、`happy1`、`happy2`。用 WorkBuddy `ImageGen`（`background: "transparent"`）或 `apiz generate`（`apiz/gpt-image-2.6-flare`），参数与提示词模板见 `references/ai-backends.md`。
- 存为 `public/assets/mascots/{greet,trouble1,trouble2,happy1,happy2}.png`；官方 Logo 存 `public/assets/logos/`（并在 `storyboard.json` 设 `"logoSrc": "assets/logos/xxx.png"`）。
- **拼总览图验收（免费）**：
  ```bash
  python <skill>/scripts/check_assets.py --project-dir <project>
  ```
  用看图工具查看 `work/assets/mascot_sheet.jpg`：核对透明底边缘、5 姿势脸一致、只有两只手、脚底无裁切。不合格只汇报，等用户决定重出哪张。

### 第 4 步：3 个画面方向与分场表（人工确认门 C）

1. 先给用户 3 个差别明显的**创意/视觉方向**（每个写清：叙事角度、底色与图案、版式重心、口号载体、配色、结尾方式），推荐其一。对应模板参数见 `references/copy-and-storyboard.md`。
   - **剧情整活模式**：若第 1 步定的是剧情脚本，画面必须逐镜独立构图，不等于「一组问答一台」。可在脚手架工程中新增独立 Composition（如 `src/CustomAd.tsx`），复用 `CrtOverlay`、`theme.ts` 字体与 `master.wav` 母带，按 `work/audio/timing.json` 生成 `customData.ts` 驱动每镜；关键是**每镜构图不同**（分屏/卡片翻转/全屏快切/巨型数字/人物举牌/收尾卡），而不是换背景图。完整范例见 `references/copy-and-storyboard.md` 第 0 节。
2. 用户选定后写 `<project>/storyboard.json`：**一组问答一台**，字段包含起止（由 `lineIds` 映射真实音频时间，禁手填秒数）、`prop` 老物件（或 `propImageSrc` 产品相框）、`mood`（问答台用 `"qa"`）、`bg`、`sloganCarrier`、公仔烦恼/开心姿势、`propNote`/`propMaterial`（材质与零件说明）。全片道具、载体、背景尽量不重样。
3. 把「非文案原句的界面字」（如台标名 `stationName`、热线 `tickerText`）单独列给用户确认（不需要就不开 `showTicker`）。

### 第 5 步：先做前 7 秒带声小样（验收门 D）

```bash
python <skill>/scripts/build_timeline.py --project-dir <project>
python <skill>/scripts/make_audio_mix.py --project-dir <project>
cd <project>
npm run typecheck
npx remotion render src/index.ts RetroTvAd4x3 renders/sample_7s.mp4 --frames=0-209 --browser-executable="<本机Chrome路径>"
```

- 要求前 7 秒至少 3 台、至少 2 次换台（文案前 7 秒句数太松时，把前两组问答排紧凑或调整 `pauseAfter`）。
- 道具特写总览（无 `--props` 内联 JSON，Windows 安全）：
  ```bash
  cd <project> && npm run showcase
  ```
  生成 `renders/props-joy.png`，道具不重复且都能认出材质零件。
- 对小样跑 `python <skill>/scripts/qc_frames.py --video <project>/renders/sample_7s.mp4 --per-second 4`，逐张看拼图自检：大字清晰不出画/不遮脸/不碰时间码；口号翻转同帧变亮；公仔不镜像、脚站正中；四角圆角处无主体物；换台不压尾音。交付 `sample_7s.mp4` + 道具特写 + 自检结论给用户确认。

### 第 6 步：全片渲染与逐秒抽帧自查（验收门 E）

小样确认后：
```bash
cd <project>
npm run render                 # renders/video_4x3.mp4（4:3 主交付）
# 用户额外要竖屏/横屏时才渲染：
# npx remotion render src/index.ts RetroTvAd9x16 renders/video_9x16.mp4 --browser-executable="..."
python <skill>/scripts/qc_frames.py --video <project>/renders/video_4x3.mp4 --per-second 2
```
用看图工具逐张检查所有 `sheet_*.jpg` 与 `qc_report.json`（查无音轨/削波/音量过小告警），确认无黑帧、无叠字、结尾 4s 配乐尾巴与关电视收尾正常后交付。**发现画面瑕疵只汇报并给改法，经同意再改再渲。**

### 第 7 步：可选点缀（用户点名才做）

- **少数字换入场**：只给少量重点词在 `narration.json` 对应句加 `"entryOverrides": {"词": "drop"}`（可选 `slam`/`drop`/`flap`/`type`/`swing`/`jump`/`slide`），再重跑 `build_timeline.py`，不用重配音。
- **白边老物件照片贴图**：几台空角落加 `"stickerImageSrc": "assets/cutouts/xxx.png"`、`"stickerCorner": "tl|tr|bl|br"`（会自动放在大字和公仔后层，带白边拍立得样式落下弹两下）。
- **局部微调**：只改用户指定频道/字段，重跑 `build_timeline.py` 并重渲受影响片段或全片（重渲本身不扣 API 积分）。换配音才回到第 2 步重打轴。

## 常用命令速查

| 目的 | 命令 |
|---|---|
| 类型检查 | `cd <project> && npm run typecheck` |
| 关键帧静帧 | `npx remotion still src/index.ts RetroTvAd4x3 renders/check.png --frame=150 --browser-executable="..."` |
| 道具总览图 | `npm run showcase` → `renders/props-joy.png` |
| 素材合规检查 | `python <skill>/scripts/check_assets.py --project-dir <project> --strict` |
| 抽帧质检 | `python <skill>/scripts/qc_frames.py --video <mp4> --per-second 2` |

## 参考文档（按需读取）

- `references/copy-and-storyboard.md`：**第 0 节创意文案方法论与《别换台！紧急插播》完整脚本/逐镜分镜示范**；其后为 `narration.json` 与 `storyboard.json` 全字段示例、`role`/停顿默认值、16 种内置道具、6 种口号载体与 6 类背景配色、3 方向提案模板。
- `references/visual-and-crt-spec.md`：六要素到组件映射、安全区坐标、换台参数、CRT 参数与验收清单。
- `references/ai-backends.md`：apiz / 即梦 CLI / WorkBuddy ImageGen 与 AudioTranscribe 的参数细节、报价审批与常见错误处理。
