# AI 后端接口细节与费用安全

原则：免费后端（edge-tts、本地能量打轴、本地 BGM/音效合成）随便迭代；**任何计费调用先报积分/价格给用户，获明确同意后才执行**。自查发现问题只汇报问题与建议，不擅自重跑扣费。平台「AI生成」水印不算缺陷，不处理。

## 1. apiz CLI

默认路径：`C:\Users\49707\.local\bin\apiz.exe`（脚本会在 PATH 与默认路径自动找）。一般也可在项目根 `.env` 配 key。

### 已封装在脚本里的调用

- `make_voice.py --provider apiz --yes`
  - 逐句执行：`apiz speak "<单句文案>" --model speech-2.8-hd --voice female-yujie --speed <speed> --output-file <mp3>`
  - 默认音色 `female-yujie`，可选 `female-chengshu` / `male-qn-jingying` 等（可用 `--apiz-voice` 覆盖）；默认语速 `--apiz-speed`（脚本默认偏快叫卖）。
  - 不带 `--yes` 时脚本打印句数与总字数后拒绝提交。
  - speak 不返回逐字时间：脚本先做能量/首词 onset 校正拼出 `timing.json`（标记为估算），追求更细字级可再跑 `align_voice.py --method apiz --yes`。
  - 遇 **HTTP 403「已达到每日调用限制」**：这是账号级每日额度（图片/视频/语音等分开计），与余额无关，**当天不要反复重试**，换免费 `edge` 或让用户改天再跑。
- `align_voice.py --method apiz --yes`（字级强制对齐，约 10 积分/分钟，不足 1 分钟按 1 分钟计，报价后加 `--yes`）
  - 内部先 `apiz upload <audio> --json` 取公网 URL，再：
    `apiz align "<空格分隔的原句全文>" --audio <url> --mode speech --output-file work/audio/apiz_align_raw.json --wait-timeout 5m --json`
  - 对齐文本始终以文案原句为准（识别只用来取时间），随后仍用能量 onset 校正首词防止偏早。

### 手动调用 apiz 生图（公仔/实物贴图）

推荐模型：**`apiz/gpt-image-2.6-flare`**（不要用 `apiz/seedream-5.0-pro` 或 qwen）。

```bash
apiz generate "提示词…" \
  --model apiz/gpt-image-2.6-flare \
  --params '{"reference_image_urls":["<参考图URL或按CLI支持格式>","..."],"aspect_ratio":"1:1","size":"1K","quality":"high","output_format":"png","background":"transparent"}' \
  --wait
```

实测参数规则（写错会 400）：
- 参考图参数名是 **`reference_image_urls`**（数组，最多 16 张）。**不是** `image_urls` / `images` / `n`。
- **`aspect_ratio`** 决定宽高比（如 `"1:1"`、`"4:3"`、`"3:4"`）；**`size`** 只是分辨率档位（`"1K"`/`"2K"`/`"4K"`），两者别混为一谈。
- `width` 与 `height` 若要传必须成对出现；`resolution` / `quality_level` 会 400。
- 原生透明底：提示词写明「透明背景 PNG，无背景、无地面色块、无投影色块残留」并传 `output_format: "png"`；若模型返回白底，改用 WorkBuddy 内置 `ImageGen` 的 `background: "transparent"`（不要拿色度抠像糊弄，透明边缘容易脏）。
- 若参考图需要 URL：本地文件先 `apiz upload <本地图> --json` 换 URL。
- **轮询坑**：`apiz tasks wait` 常返回 404，**不要用**；查任务用 `apiz tasks get <taskId>`。`generate` 能 `--wait` 就优先 `--wait` 一次等到结果。

## 2. 即梦画布 CLI（`dreamina-canvas.exe`）

路径：`C:\Users\49707\bin\dreamina-canvas.exe`（已登录，账号积分有限，例如可能只剩几十积分，务必先看报价）。

### 为什么走 `make_voice.py --provider dreamina`

脚本已封装完整安全状态机（`work/audio/dreamina_job.json`），手动调 CLI 极易误写用户当前画布或重复建节点扣费：

1. **独立画布**：`ensure_dedicated_canvas` 用 `uuid5(NAMESPACE_URL, "retro-tv-ad::" + project路径)` 生成固定 UUID 创建/复用画布 `TVAd_*`。**绝不加 `--use` 切用户当前画布**（用户当前画布可能是别的正式项目）。
2. **节点参数**（先本地 `--dry-run` 校验再真建节点）：
   ```
   node create audio --model seed_audio_v1 --mode tts --scenario omni-dubbing \
     --prompt "<风格指令前缀 + 带换行/标点的完整文案>" \
     --project-id <独立画布ID> --title "<标题>旁白" \
     --voice-id 7597329815800123954 --dry-run
   ```
   - 模型：`seed_audio_v1`；场景：`omni-dubbing`（全能配音，可用 `--dm-scenario text-reading` + `--dm-voice-name` 走普通朗读）。
   - 默认音色 `TVB女声 Pro`：`voice_id = 7597329815800123954`（`--dm-voice-id` 可换）。
   - 默认指令前缀（`--style-directive` 可改）：`用九十年代电视购物广告的口吻，情绪极度亢奋夸张，语速很快，像在叫卖促销，每句结尾用力上扬`（原文参考写“电视购物广的”，此处补全语义更稳；设 `--style-directive ""` 关闭前缀）。
3. **只报价阶段（默认，不加 `--approve-credits`）**：建完节点执行 `node quote` 拿到积分估价后退出，不 `run`。
4. **批准后续跑**：用户明确同意报价（或指定上限）后加 `--approve-credits <N>` 重跑同一命令：
   - 读同一 `dreamina_job.json`：若 `promptHash` 变了（说明文案或音色提示改过了），**直接中止防误扣**，提示用户确认后把旧 `dreamina_job.json` 改名备份再重新报价。
   - 复用已记录的 `nodeId` 不重复建节点：`node confirm --credit-ceiling N --yes` → `node run --credit-token ... --submit-id ... --yes` → 轮询 `operation status` → 下载音频。
   - 已下载完成且 `status == "downloaded"` 时再次执行只复用本地 `dreamina_full.wav`，**绝不重跑**。
5. **下载后自动对齐**：整篇一次出的音频无逐句时间戳，默认 `--align energy`（免费本地能量分段 DP 对齐，实测句起点平均误差约 0.031s、最大 0.055s，小于 2 帧）并自动做首词能量校正与静音裁切。要更细字级可 `--align apiz`（先告知约 10 积分/分钟）。

### 超时/中断恢复

- 脚本超时或进程被杀后，直接重跑同一条带 `--approve-credits N` 的命令即可（状态机幂等续跑）。
- 不要为“快点好”删掉 `dreamina_job.json` 重来——那会新建节点重新扣费。

## 3. WorkBuddy 内置生图 `ImageGen`（公仔首选）

用于生成原生透明底搪胶公仔，无需 apiz 积分，支持参考图 i2i 锁形象一致性（首次需 `ToolSearch` 加载 `ImageGen` schema）：

- 关键参数：`prompt`、`background: "transparent"`、`size`（如 1024×1024）、`images`（参考图路径数组，先查 schema 确认字段名）、输出保存路径。

### 5 姿势提示词模板（中文可直接用）

统一风格锚点（每张都带上，保持一致）：
> 以参考图中的角色形象为唯一原型，做成九十年代日本复古搪胶玩具（Sofubi）风格的 Q 版立体公仔，三头身比例，圆润饱满，搪胶哑光柔光材质，细腻表面质感与真实体积光影，五官配色与参考图严格一致，**只有两只手、两条腿，全身完整入镜不裁切**，纯正面或微侧 15 度站姿，双脚自然并拢站立在画面底部中央偏上，**原生透明背景 PNG**，不要背景、不要底座、不要场景、不要文字、不要水印遮挡主体。

| 姿势文件名 | 追加动作描述 |
|---|---|
| `greet.png`（基准，先生成并给用户确认） | 右手高举挥手打招呼，左手叉腰，表情灿烂自信大笑，眼睛弯起，活力满满 |
| `trouble1.png`（烦恼 1） | 双手抱头抓耳挠腮，眉头皱成八字，嘴角向下撇，一脸崩溃烦恼，身体微微缩起 |
| `trouble2.png`（烦恼 2） | 左手扶额叹气，右手无奈摊开下垂，满头大汗（卡通汗滴可少量），表情苦恼发愁 |
| `happy1.png`（开心 1） | 双手高高举过头顶欢呼万岁，双脚轻快离地小跳，张嘴开怀大笑，兴奋庆祝 |
| `happy2.png`（开心 2） | 双手竖起大拇指举在胸前两侧，单眼眨眼 wink，露出骄傲满意的大笑容 |

**一致性技巧**：第 1 张 `greet` 通过后，后 4 张把「用户原形象参考图 + 已确认的 `greet.png`」两张一起放进参考图列表（图生图/多参考），并在提示词写「第二张参考图决定了本公仔的搪胶材质、比例与脸部画法，必须和它像同一个玩具的不同姿势」。**不要镜像翻转 PNG** 来凑姿势。

生成后用 `python <skill>/scripts/check_assets.py --project-dir <project>` 生成棋盘格总览图 `work/assets/mascot_sheet.jpg` 交给用户看。若某张脸崩/多手/非透明，只汇报哪张什么问题，问用户是否重出该张。

## 4. 外部 BGM 与音频识别 `AudioTranscribe`

- **外部机械电子 BGM**：用户若有 AI 音乐工具生成的 90s 电子纯音乐（无歌词、节奏稳），直接：
  `python <skill>/scripts/make_audio_mix.py --project-dir <project> --bgm-file <音乐路径.mp3>`
  脚本会自动循环/裁切、按 RMS 归一到基准电平 × `--bgm-gain`、对人声做闪避并混入换台与收尾音效。
- **WorkBuddy 内置 `AudioTranscribe`（长音频 ASR）**：适合用户拿来一段别人录好的干声却不确定说了什么时，先转出文字草稿，再与文案逐句核对。注意 ASR 文本只用来核对“有没有吞字/重句”，**时间轴文本仍以定稿 `narration.json` 为准**；打轴优先用 `align_voice.py --method energy`（免费）或 `--method apiz`（字级付费）。
