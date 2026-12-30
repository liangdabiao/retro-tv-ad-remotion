import React from "react";
import {interpolate} from "remotion";
import type {LineVisual, WordToken} from "./types";
import {fonts} from "./theme";
import {clamp, estimateTextWidth, frameOf, seeded} from "./shared";

export interface BigWordsProps {
  line: LineVisual;
  frame: number;
  fps: number;
  width: number;
  height: number;
  fontFamily: string;
  bandTopRatio?: number;
  bandHeightRatio?: number;
  /** 对少量词自定义入场（键为去掉标点后的词组文本） */
  entryMap?: Record<string, WordToken["entry"]>;
}

interface TokenLayout {
  token: WordToken;
  rowIdx: number;
  colIdx: number;
  xCenter: number;
  fontSize: number;
  svgW: number;
  svgH: number;
  tilt: number;
  schemeIdx: number;
}

const SCHEMES = [
  // [渐变浅, 渐变中, 渐变深, 内描边rim, 挤出extrude] —— 全部使用深色/饱和内描边，闷灰底上也高对比
  {g0: "#fff8b0", g1: "#ffd400", g2: "#ff9f00", rim: "#d91e18", ext: "#8c110c"},
  {g0: "#fffbe0", g1: "#ffd400", g2: "#f5a400", rim: "#1b56d6", ext: "#0f2f8a"},
  {g0: "#ffe066", g1: "#ff7b00", g2: "#ef2b2d", rim: "#9e0b2e", ext: "#6e071b"},
  {g0: "#b8f7ff", g1: "#22d3ee", g2: "#06a5d8", rim: "#17356b", ext: "#0d2147"},
];

const splitRows = (tokens: WordToken[]): WordToken[][] => {
  const clean = tokens.filter((t) => t.text.length > 0);
  if (clean.length <= 2) return [clean];
  const lens = clean.map((t) => t.text.length);
  const total = lens.reduce((a, b) => a + b, 0);
  if (total <= 6) return [clean];
  let bestK = 1;
  let bestDiff = Infinity;
  let acc = 0;
  for (let k = 1; k < clean.length; k++) {
    acc += lens[k - 1];
    const diff = Math.abs(total - 2 * acc) + (k === clean.length - 1 ? 2 : 0);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestK = k;
    }
  }
  return [clean.slice(0, bestK), clean.slice(bestK)];
};

const tokenAnim = (
  localF: number,
  token: WordToken,
  W: number,
  H: number,
  maxScale = 1.8,
): {style: React.CSSProperties; shownText: string} => {
  const clampOpt = {extrapolateLeft: "clamp", extrapolateRight: "clamp"} as const;
  let sx = 1;
  let sy = 1;
  let dx = 0;
  let dy = 0;
  let rot = 0;
  let rx = 0;
  let shownText = token.text;

  switch (token.entry) {
    case "drop":
      dy = interpolate(localF, [0, 7, 11, 15], [-H * 0.5, 20, -12, 0], clampOpt);
      rot = interpolate(localF, [0, 7, 15], [-10, 4, 0], clampOpt);
      break;
    case "flap":
      rx = interpolate(localF, [0, 9], [-92, 0], clampOpt);
      break;
    case "type":
      shownText = token.text.slice(0, Math.max(1, Math.ceil(((localF + 1) / 8) * token.text.length)));
      break;
    case "swing":
      rot = interpolate(localF, [0, 5, 10, 15], [-36, 22, -10, 0], clampOpt);
      break;
    case "jump":
      dy = interpolate(localF, [0, 5, 8, 12], [H * 0.25, -30, 6, 0], clampOpt);
      sy = interpolate(localF, [0, 5, 7, 10], [0.75, 1.14, 0.94, 1], clampOpt);
      break;
    case "slide":
      dx = interpolate(localF, [0, 6, 10], [W * 0.35, -14, 0], clampOpt);
      break;
    case "slam":
    default:
      sx = interpolate(localF, [0, 4, 7, 10], [maxScale, 0.92, 1.05, 1], clampOpt);
      sy = sx;
      rot = interpolate(localF, [0, 4, 10], [-10, 3, 0], clampOpt);
      break;
  }

  return {
    style: {
      transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) perspective(700px) rotateX(${rx.toFixed(1)}deg) rotate(${rot.toFixed(1)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`,
      opacity: 1,
    },
    shownText,
  };
};

export const BigWords: React.FC<BigWordsProps> = ({
  line,
  frame,
  fps,
  width: W,
  height: H,
  fontFamily,
  bandTopRatio = 0.115,
  bandHeightRatio = 0.41,
}) => {
  const rows = splitRows(line.tokens);
  const fontCss = fontFamily === "kuaile" ? fonts.kuaile : fonts.huangyou;
  const maxRowWidth = W * (H > W ? 0.80 : 0.76);

  const layouts: TokenLayout[] = [];
  rows.forEach((rowTokens, rowIdx) => {
    const baseSize = rows.length === 1 ? Math.min(H * 0.215, H * bandHeightRatio * 0.86) : Math.min(H * 0.148, H * bandHeightRatio * 0.46);
    const rawWidths = rowTokens.map((t) => estimateTextWidth(t.text, baseSize));
    const rawGap = baseSize * 0.20;
    const rawTotal = rawWidths.reduce((a, b) => a + b, 0) + rawGap * Math.max(0, rowTokens.length - 1);
    const fitScale = Math.min(1, maxRowWidth / Math.max(1, rawTotal));
    const fs = Math.max(34, baseSize * fitScale);
    const widths = rowTokens.map((t) => estimateTextWidth(t.text, fs));
    const gap = fs * 0.20;
    const totalW = widths.reduce((a, b) => a + b, 0) + gap * Math.max(0, rowTokens.length - 1);

    // 行基线位置：整体在 band 内垂直居中
    const rowPitch = (H * bandHeightRatio) / rows.length;
    const rowCenterY = H * bandTopRatio + rowPitch * (rowIdx + 0.52);

    let cursorX = W / 2 - totalW / 2;
    rowTokens.forEach((tok, colIdx) => {
      const tw = widths[colIdx];
      const globalIdx = layouts.length;
      const rng = seeded(line.index * 997 + globalIdx * 131 + 7);
      layouts.push({
        token: tok,
        rowIdx,
        colIdx,
        xCenter: cursorX + tw / 2,
        fontSize: fs,
        svgW: tw + fs * 1.5,
        svgH: fs * 2.05,
        tilt: (colIdx % 2 === 0 ? -3.5 : 3.5) + (rng() - 0.5) * 3,
        schemeIdx: (line.index + globalIdx) % SCHEMES.length,
      });
      cursorX += tw + gap;
      void rowCenterY;
    });
  });

  return (
    <div style={{position: "absolute", inset: 0, pointerEvents: "none", zIndex: 20}}>
      {layouts.map((lay) => {
        const startFrame = frameOf(lay.token.startSec, fps);
        const localF = frame - startFrame;
        if (localF < 0) return null;

        const fs = lay.fontSize;
        const rowPitch = (H * bandHeightRatio) / rows.length;
        const slotCenterY = H * bandTopRatio + rowPitch * (lay.rowIdx + 0.52);
        // 进场放大也不出画、不碰顶部台标/时间码（安全上边界 H*0.11）
        const maxScaleByWidth = (maxRowWidth * 0.92) / Math.max(1, estimateTextWidth(lay.token.text, fs) * 1.12);
        const maxScaleByTop = Math.max(1.15, (slotCenterY - H * 0.11) / (fs * 0.85));
        const maxScale = Math.max(1.15, Math.min(2.15, maxScaleByWidth, maxScaleByTop));
        const {style: animStyle, shownText} = tokenAnim(localF, lay.token, W, H, maxScale);
        const sw = Math.max(6, fs * 0.085);
        const sc = SCHEMES[lay.schemeIdx];
        const svgId = `bw-${line.index}-${lay.rowIdx}-${lay.colIdx}`;
        const cx = lay.svgW / 2;
        const baseline = lay.svgH * 0.72;

        // 落地冲击星芒环（第 4~15 帧）
        const burstP = interpolate(localF, [4, 15], [0, 1], {extrapolateLeft: "clamp", extrapolateRight: "clamp"});
        const burstOpacity = localF >= 3 && localF <= 15 ? (1 - burstP) * 0.85 : 0;

        return (
          <div
            key={`${line.id}-tok-${lay.rowIdx}-${lay.colIdx}`}
            style={{
              position: "absolute",
              left: lay.xCenter - lay.svgW / 2,
              top: slotCenterY - lay.svgH / 2,
              width: lay.svgW,
              height: lay.svgH,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div style={{...animStyle, width: "100%", height: "100%", transformOrigin: lay.token.entry === "swing" ? "50% 0%" : "50% 65%"}}>
              <svg width={lay.svgW} height={lay.svgH} viewBox={`0 0 ${lay.svgW} ${lay.svgH}`} style={{overflow: "visible", display: "block"}}>
                <defs>
                  <linearGradient id={svgId} x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor={sc.g0} />
                    <stop offset="46%" stopColor={sc.g1} />
                    <stop offset="100%" stopColor={sc.g2} />
                  </linearGradient>
                </defs>

                {burstOpacity > 0 ? (
                  <g transform={`translate(${cx}, ${baseline - fs * 0.35})`} opacity={burstOpacity}>
                    {Array.from({length: 12}).map((_, k) => {
                      const ang = (k / 12) * Math.PI * 2;
                      const r1 = fs * (0.55 + burstP * 0.35);
                      const r2 = r1 + fs * 0.26 * (1 - burstP * 0.6);
                      return (
                        <line
                          key={k}
                          x1={Math.cos(ang) * r1}
                          y1={Math.sin(ang) * r1}
                          x2={Math.cos(ang) * r2}
                          y2={Math.sin(ang) * r2}
                          stroke="#fff7ae"
                          strokeWidth={Math.max(4, fs * 0.045)}
                          strokeLinecap="round"
                        />
                      );
                    })}
                  </g>
                ) : null}

                {/* RGB 色散重影（老显像管荧光错位） */}
                <text x={cx - fs * 0.016} y={baseline} textAnchor="middle" fontFamily={fontCss} fontSize={fs} fill="#00e5ff" opacity={0.28}>
                  {shownText}
                </text>
                <text x={cx + fs * 0.016} y={baseline} textAnchor="middle" fontFamily={fontCss} fontSize={fs} fill="#ff1744" opacity={0.28}>
                  {shownText}
                </text>

                {/* 外轮廓黑粗边（圆角连接，绝无尖刺） */}
                <text
                  x={cx}
                  y={baseline + fs * 0.12}
                  textAnchor="middle"
                  fontFamily={fontCss}
                  fontSize={fs}
                  fill="#1d0803"
                  stroke="#1d0803"
                  strokeWidth={sw * 2.55}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  paintOrder="stroke fill"
                >
                  {shownText}
                </text>

                {/* 3D 厚度叠层 */}
                {Array.from({length: 7}).map((_, k) => {
                  const step = ((7 - k) / 7) * fs * 0.115;
                  const c = k > 4 ? "#5c0b07" : sc.ext;
                  return (
                    <text
                      key={k}
                      x={cx + (7 - k) * 0.5}
                      y={baseline + step}
                      textAnchor="middle"
                      fontFamily={fontCss}
                      fontSize={fs}
                      fill={c}
                      stroke={c}
                      strokeWidth={sw * 1.35}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      paintOrder="stroke fill"
                    >
                      {shownText}
                    </text>
                  );
                })}

                {/* 主字面：粗圆描边 + 渐变填充 */}
                <text
                  x={cx}
                  y={baseline}
                  textAnchor="middle"
                  fontFamily={fontCss}
                  fontSize={fs}
                  fill={`url(#${svgId})`}
                  stroke={sc.rim}
                  strokeWidth={sw}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  paintOrder="stroke fill"
                >
                  {shownText}
                </text>
              </svg>
            </div>
          </div>
        );
      })}
    </div>
  );
};
