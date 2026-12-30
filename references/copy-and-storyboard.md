# 文案与分场表参考

## 0. 创意文案方法论（本 skill 的核心，先读这一节）

**广告好不好看，先取决于文案有没有戏，再取决于画面。** 同一个模板换配色、换口号，只会产出雷同片子；本 skill 禁止把「开场＋4 组问答＋同口号」当默认答案。

### 四条创意铁律（第 1 条是广告的底线）

1. **商品名称必须由人声念出**：广告的目的是推广商品，不是讲段子。前 3 句内必须明确喊出**商品名称 + 品类 + 获取方式**（例：「大湾区梁工 Skill，复古广告开源！」）；只靠台标、网址、画面卡片暗示不算交代。全片至少 2 次出现商品名（开场亮相 + 收尾或中段强调）。
2. **口号点 2–3 次**：开场点一次立调子、收尾点一次收记忆，其余靠剧情推进、对仗三连、具体人物与荒诞反差撑记忆点；**既不能 4 组机械刷屏，也不能整条片子一次不喊**。
3. **少朗读、要上口**：全片 12–18 句、总字数 **70–100 字**，单句以 3–8 字为主，能一口气念完；多用短促对仗（「字自己砸！台自己换！声自己嗨！」），少用书面语和长定语。
4. **分镜跟文案走**：每换一个叙事动作就换一次构图，不套「中间大字＋左下道具＋圆台」同一骨架。台词说「左右对比」就左右分屏，说「不要钱」就砸巨型 `¥0`＋金币雨，说「台长求饶」就让人物举牌。

### 六种可用的创意桥段（挑 2–3 种组合，别全堆）

| 桥段 | 写法 | 对应画面 |
|---|---|---|
| 前后对比 | 「昨天不会剪，今天做八条！」 | 左灰暗 / 右金光分屏，逐台点亮八台小电视 |
| 对仗三连 | 「字自己砸！台自己换！声自己嗨！」 | 三句全屏快切，每句一套颜色与特效 |
| 身份反差 | 「隔壁老王」「台长求饶」 | 具体人物出场，举牌 / 吐槽 |
| 数字暴击 | 「最吓人的是——不要钱！」 | 巨型 `¥0` 由远及近 + 金币雨 |
| 荒诞升级 | 「热线打爆」「不然播到天亮」 | 电话震动、来电数字狂飙、铃铛波 |
| 短促催单 | 「点开链接，点个星，」 | 星标 + 链接大卡 + 关电视断电 |

**对照**：❌「做广告烧钱？→ 上头到爆」「画面不够土？→ 上头到爆」「配音不够嗨？→ 上头到爆」「字幕不够胖？→ 上头到爆」（四组填空，无剧情、无信息）。✅ 下面示范脚本（有人物、有转折、有对仗、有反差，85 字）。

### 完整示范：《别换台！紧急插播》（推广 `github.com/liangdabiao/retro-tv-ad-remotion`）

| 镜头 | 台词（逐句 3–8 字） | 这一镜画什么（逐镜不同构图） |
|---|---|---|
| 01 紧急插播 | **大湾区梁工 Skill！** / **开源复古广告！** | 红黄放射＋上下警戒条＋旋转警灯，大字砸出冲击波裂纹，爆炸贴弹出 |
| 02 前后对比 | 昨天不会剪， / 今天做八条！ | 左右分屏：左灰暗老电视＋剪影，右金光 2×4 八台小彩电逐台点亮 |
| 03 商品亮相 | **大湾区梁工 Skill，** / **开源复古广告！** | 深蓝代码雨＋中央仓库卡片 3D 翻转（星标＋代码色块，不写额外文字） |
| 04 三连快切 | 字自己砸！ / 台自己换！ / 声自己嗨！ | 金黄落字裂纹 → 青蓝彩条测试卡＋旋钮 → 玫红大喇叭喷声波与音符 |
| 05 价格暴击 | 最吓人的是—— / 不要钱！ | 暗蓝聚光灯，巨型 `¥0` 由远及近砸下＋金币雨＋爆炸贴 |
| 06 热线与台长 | 热线打爆， / 台长求饶： / 梁工别播了！ | 左侧拨号电话狂震＋来电数字狂飙；右侧西装台长举白牌，大字落在牌面摇摆 |
| 07 催单收尾 | 点开链接， / 点个星， / **开源复古广告！** | 蓝金放射＋星标＋三句递进大字；人声后压暗弹片尾卡与网址，最后 0.55s 关电视 |

整套 **17 句、约 92 字**：商品名「大湾区梁工 Skill」开场与商品亮相各喊一次；口号「开源复古广告」在开场、商品亮相、收尾共 3 次（点题卖点，不刷屏），靠「昨天/今天 → 商品亮相 → 三连 → 不要钱 → 台长求饶 → 点个星」层层递进。
剧情整活模式的实现方式：用 `make_voice.py` 生成 `timing.json` 与 `master.wav`，把句时间导出成 `src/customData.ts`，再写 `src/CustomAd.tsx` 独立 Composition（复用 `CrtOverlay` / `theme.ts` / `master.wav`），按上表逐镜绘制；`storyboard.json` 的 `channels.lineIds` 仍用于换台静电对齐。

## 1. `narration.json`

JSON 数组，顺序即配音朗读与分场顺序。支持外层 `{ "lines": [...] }` 包装（脚本会自动取 `lines`）。

```json
[
  {
    "id": "L01",
    "text": "阿真好物",
    "role": "opening",
    "tokens": ["阿真", "好物"]
  },
  {
    "id": "L02",
    "text": "闪亮登场",
    "role": "opening",
    "tokens": ["闪亮", "登场"]
  },
  {
    "id": "L03",
    "text": "电线又缠成一团？",
    "role": "problem",
    "pairId": "qa1",
    "tokens": ["电线", "又缠成", "一团"]
  },
  {
    "id": "L04",
    "text": "理线宝！",
    "role": "slogan",
    "pairId": "qa1",
    "tokens": ["理线宝"],
    "pauseAfter": 0.38
  }
]
```

### 字段说明

| 字段 | 必填 | 说明 |
|---|---|---|
| `id` | 否 | 默认 `L01`…`L16`；分场表 `lineIds` 引用它 |
| `text` | 是 | 每句 3–8 字最佳；是屏幕大字与 TTS 的唯一文案来源 |
| `role` | 建议填 | `opening`（开场）/ `problem`（场景烦恼问句）/ `slogan`（口号，触发翻转与口号牌）/ `how`（怎么帮你）/ `question`（反问催促）/ `cta`（关注行动） |
| `pairId` | 否 | 同一组问答填同一个（如 `qa1`），便于人读核对 |
| `tokens` | 否 | 词槽切分数组；省略时自动按 2/3 字平衡切分。拼接后汉字/字母/数字序列必须等于 `text`（标点可省略，禁止换字加字漏字） |
| `entry` | 否 | 本句所有词默认入场：`slam`（默认砸入）/`drop`（掉落）/`flap`（翻牌）/`type`（逐字打出感）/`swing`（荡下）/`jump`（跳上）/`slide`（侧滑） |
| `entryOverrides` | 否 | 只给个别词换入场，如 `{"理线宝": "drop"}`（键为去掉尾标点后的词文本）。第 7 步点缀只用这个，别全片滥用 |
| `pauseAfter` | 否 | 句后停顿秒数。默认：`problem`/`question` 为 `0.06`；跨台角色（`opening`/`slogan`/`how`）为 `0.38`（给 0.3s 换台留净空，不压上一句尾音）。`--pause` 改基础值，单项 `pauseAfter` 优先 |
| `isSlogan` | 否 | 等价于 `role == "slogan"`，二选一 |

- 首句前有 `leadIn` 静默（默认 `0.25s`），舞台先亮再开口。
- `timing.json` 中 `charStarts[i]` 是 `text` 第 i 个字符（含标点占位）的发声时间（秒，绝对时间轴），标点继承下一个非标点字时间并保证单调不减。

## 2. `storyboard.json`

不写 `storyboard.json` 或没有 `channels` 时，`build_timeline.py` 会按 `role` 自动分组草稿（道具自动轮换取不重样），但正式流程应先给用户确认分场表再写。

```json
{
  "title": "理线宝复古广告",
  "accountName": "阿真好物",
  "stationName": "阿真购物频道",
  "slogan": "理线宝",
  "theme": "supermarket",
  "fontFamily": "huangyou",
  "sloganCarrier": "burst",
  "transitionDuration": 0.3,
  "tailSeconds": 4.0,
  "tvOffDuration": 0.55,
  "crtIntensity": 1.0,
  "mascotDir": "assets/mascots",
  "logoSrc": "assets/logos/brand_logo.png",
  "showStationBadge": true,
  "showCountdown": true,
  "showTicker": false,
  "tickerText": "",
  "endCardText": "",
  "channels": [
    {
      "id": "CH01",
      "channelNo": 1,
      "lineIds": ["L01", "L02"],
      "mood": "bright",
      "bg": "rays_red",
      "prop": "telephone",
      "mascotStaticPose": "greet",
      "sloganBadge": false,
      "transitionIn": "static-roll",
      "sloganCarrier": "burst",
      "propNote": "旋转拨号盘电话，听筒线轻微摆动",
      "propMaterial": "奶白烤漆机身 + 黄铜铭牌 + 黑色胶木听筒"
    },
    {
      "id": "CH02",
      "channelNo": 2,
      "lineIds": ["L03", "L04"],
      "mood": "qa",
      "bg": "checker_curtain",
      "prop": "fan",
      "mascotTroublePose": "trouble1",
      "mascotJoyPose": "happy1",
      "sloganCarrier": "chain",
      "transitionIn": "line-collapse",
      "sloganBadge": true,
      "propImageSrc": "",
      "stickerImageSrc": "",
      "stickerCorner": "tl"
    }
  ]
}
```

### 频道行绑定（三选一）

- `lineIds`: `["L03", "L04"]`（推荐，语义清晰）
- `lineIndices`: `[2, 3]`（0-based）
- `lineNums`: `[3, 4]`（1-based）

**校验规则**：各台 `lineIds` 解析出的句序号必须按顺序、无遗漏、无重复覆盖 `[1..N]`。每台 `startSec` = 本台首句 `startSec`（第 1 台固定为 0）；`endSec` = 下一台 `startSec`（最后一台 = 人声末尾 + `tailSeconds`）。口号翻转帧 = 台内首个 `slogan` 行的真实 `startSec`，毫秒级对齐人声。

### 全片级字段

| 字段 | 默认 | 说明 |
|---|---|---|
| `theme` / 台级 `bg` | `supermarket` | 背景配色：`supermarket`/`rays_red`（红底黄光放射超市风）、`studio_blue`（深蓝放射演播室）、`checker_curtain`（紫红棋盘格幕布）、`polka_pop`（玫红波点）、`shelf_wall`（暖橙货架墙）、`starlight`（紫蓝星芒晚会） |
| `fontFamily` | `huangyou` | `huangyou`（站酷黄油体，粗厚广告字）或 `kuaile`（站酷快乐体，更圆润稚拙） |
| `sloganCarrier` | `burst` | 口号牌载体：`burst`（爆炸贴）、`chain`（铁链吊牌带衰减摆动）、`ribbon`（横幅绶带）、`stamp`（印章盖下）、`flip`（翻牌）、`neon`（霓虹灯牌辉光） |
| `mood` | 自动 | `qa`（问答翻转：闷灰→高饱和亮色 + 撤掉冷灰压暗层 + 公仔烦→喜 + 礼花）/ `bright`（全程亮色，用于开场、怎么帮你）/ `outro`（结尾催单，公仔更大，默认高度比 0.50） |
| `mascotHeightRatio` | 0.30（outro 0.50） | 公仔相对画面高度比例 |
| `prop` | `productBox` | 内置代码道具 key（见下表），或 `customSvg`（字符串 SVG 内部片段，仍禁文字） |
| `propImageSrc` | `""` | 真实产品图（相对 `public/` 的路径，如 `assets/products/p1.png`）。放在红金复古相框内 `contain` 不裁切；文件不存在时脚本告警并回退代码道具 |
| `transitionIn` | 4 种轮换 | `static-roll`（滚走+雪花）、`line-collapse`（压成一条亮线再弹开）、`slide-push`（横推）、`tuning-flash`（雪花调台闪光） |
| `transitionDuration` | `0.3` | 换台秒数（帧级窗口 `[nextStart - dur, nextStart)`） |
| `sloganBadge` | `true` | 口号行是否显示口号牌（`false` 则口号也走大字砸入）。`sloganCarrier` 也可按台单独覆盖 |
| `uiLabels` | `[]` | 保留字段；**非文案字不要加进画面**，界面字只有 `stationName`/`logoSrc`/`showCountdown`/`tickerText`（先经用户确认） |
| `stickerImageSrc` / `stickerCorner` | `""` / `tl` | 第 7 步白边老物件照片贴图，可选角 `tl`/`tr`/`bl`/`br`，放在字和公仔后层（zIndex 8） |
| `mascotDir` / `logoSrc` | `assets/mascots` / `""` | `logoSrc` 指向官方彩色 Logo（如 `assets/logos/logo.png`），显示在左上 CRT 台标位 |
| `endCardText` / `tailSeconds` | `""` / `4.0` | 片尾卡文案（如最终页网址）：只在最后 `tailSeconds` 纯配乐尾巴显示红金卡片，不占大字词槽；同时可配 `showTicker`+`tickerText` 底部滚动。卡片上的「欢迎光临 {stationName}」同样需先给用户确认 |

## 3. 内置 16 件老物件道具（`src/propsLibrary.tsx`）

全部统一粗外轮廓 + 内描线 + 渐变金属/搪瓷/木纹/玻璃材质 + 投影 + 运动零件（随 `phase` 与帧驱动），内部不绘制任何文字（刻度用线、条码用竖条代替）。

| key | 道具 | 适合场景文案举例 |
|---|---|---|
| `telephone` | 拨号电话 | 接线忙/占线/听不见/客服忙 |
| `fan` | 台扇 | 闷热/风小/摇头卡顿/电费高 |
| `cassette` | 磁带随身听/卡带 | 缠带/倒带/音质杂/没声 |
| `riceCooker` | 电饭煲 | 夹生/糊锅/煮饭慢 |
| `thermos` | 铁皮保温瓶 | 水凉/保温差/倒水烫手 |
| `alarmClock` | 双铃闹钟 | 睡过头/迟到/叫不醒 |
| `tv` | 老式彩电 | 雪花/信号差/画面糊 |
| `camera` | 胶片相机 | 对焦难/胶卷贵/拍糊 |
| `sewingMachine` | 缝纫机 | 断线/跳针/缝不直 |
| `typewriter` | 打字机 | 敲字慢/卡键/报表多 |
| `calculator` | 计算器 | 算账乱/按错/账目多 |
| `kettle` | 电热水壶 | 烧水慢/水垢/想喝热水 |
| `gameConsole` | 红白游戏机 | 卡关/手柄不灵/双人抢 |
| `lamp` | 台灯 | 光线暗/刺眼/写作业累眼 |
| `iron` | 电熨斗 | 衣服皱/熨不平/上班急 |
| `productBox` | 复古产品包装盒 | 压轴产品亮相/“我怎么帮你”/收尾 CTA |

道具默认放画面左侧舞台 `centerX = W*0.20`（4:3 下约 x=288），大字居中偏右（最大行宽约 `W*0.76`）避开道具主体，公仔站右下/地面正中不遮字。需要自有产品包装时优先 `propImageSrc` 而非硬改代码道具。

## 4. 3 个画面方向提案模板（第 4 步交给用户选）

每个方向 4–6 行写全这 6 项：

1. **方向名与一句话气质**：如「A. 供销社红电台 · 最正点叫卖」/「B. 蓝台演播厅 · 家电测评栏目」/「C. 棋盘古堡夜市 · 霓虹迪斯科」。
2. **底与边框小件**：`theme` 背景 key + 放射线/棋盘格/波点/货架 + 外框描边色。
3. **口号载体**：`sloganCarrier`（爆炸贴 / 铁链吊牌 / 绶带横幅 / 印章 / 翻牌 / 霓虹）。
4. **版式**：默认「左道具 + 中右大字 + 右下公仔」，或用户要求居中对称/结尾大卡。
5. **配色与字色**：主红+金黄、宝蓝+明黄、紫红+青柠黄等（模板已配高对比饱和深 rim）。
6. **结尾方式**：productBox 大字台 + 倒计时 + 公仔欢呼 → 4s 配乐 → 关电视白线熄灭。
