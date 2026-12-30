import React from "react";
import {AbsoluteFill, interpolateColors} from "remotion";
import {palettes, resolvePalette} from "./theme";
import {seeded} from "./shared";

export const Backgrounds: React.FC<{
  bg: string;
  theme: string;
  moodProgress: number;
  frame: number;
  width: number;
  height: number;
}> = ({bg, theme, moodProgress, frame, width: W, height: H}) => {
  const pal = palettes[bg] || resolvePalette(bg, theme);
  const bgColor = interpolateColors(moodProgress, [0, 1], [pal.bgDull, pal.bgBright]);
  const rayColor = interpolateColors(moodProgress, [0, 1], [pal.rayDull, pal.rayBright]);
  const key = bg || theme || "rays_red";
  const mode = ["rays_red", "supermarket", "rays_yellow"].includes(key)
    ? "rays"
    : key === "polka_pop"
      ? "polka"
      : key === "checker_curtain"
        ? "curtain"
        : key === "studio_blue"
          ? "studio"
          : key === "shelf_wall"
            ? "shelf"
            : key === "starlight"
              ? "star"
              : "rays";

  return (
    <AbsoluteFill style={{background: bgColor, overflow: "hidden"}}>
      {mode === "rays" ? (
        <svg width={W} height={H} style={{position: "absolute", inset: 0}}>
          <g transform={`rotate(${frame * (0.12 + moodProgress * 0.35)} ${W / 2} ${H * 0.52})`}>
            {Array.from({length: 24}).map((_, i) => {
              if (i % 2 !== 0) return null;
              const a1 = (i / 24) * Math.PI * 2;
              const a2 = ((i + 1) / 24) * Math.PI * 2;
              const R = Math.max(W, H) * 1.3;
              const cx = W / 2;
              const cy = H * 0.52;
              return (
                <polygon
                  key={i}
                  points={`${cx},${cy} ${cx + Math.cos(a1) * R},${cy + Math.sin(a1) * R} ${cx + Math.cos(a2) * R},${cy + Math.sin(a2) * R}`}
                  fill={rayColor}
                />
              );
            })}
          </g>
          <circle cx={W / 2} cy={H * 0.52} r={H * 0.36} fill="rgba(255,255,255,0.10)" />
        </svg>
      ) : null}

      {mode === "polka" ? (
        <svg width={W} height={H} style={{position: "absolute", inset: 0}}>
          {Array.from({length: 14}).map((_, r) =>
            Array.from({length: 20}).map((__, c) => {
              const step = W / 15;
              const x = c * step + (r % 2 ? step / 2 : 0) - step * 0.3;
              const y = r * step * 0.92 - 20;
              const colors = [pal.accent, pal.secondary, "#ffffff", rayColor];
              const col = moodProgress > 0.5 ? colors[(r + c) % colors.length] : rayColor;
              const rad = step * (0.24 + 0.03 * Math.sin(frame * 0.08 + r + c));
              return <circle key={`${r}-${c}`} cx={x} cy={y} r={rad} fill={col} opacity={0.68} stroke="rgba(0,0,0,0.12)" strokeWidth={3} />;
            }),
          )}
        </svg>
      ) : null}

      {mode === "studio" ? (
        <svg width={W} height={H} style={{position: "absolute", inset: 0}}>
          <defs>
            <linearGradient id="spotCone" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fff6c4" stopOpacity={0.38 + moodProgress * 0.25} />
              <stop offset="100%" stopColor="#fff6c4" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <polygon points={`${W * 0.12},-20 ${W * 0.25},-20 ${W * 0.72},${H * 0.92} ${W * 0.30},${H * 0.92}`} fill="url(#spotCone)" />
          <polygon points={`${W * 0.88},-20 ${W * 0.75},-20 ${W * 0.28},${H * 0.92} ${W * 0.70},${H * 0.92}`} fill="url(#spotCone)" />
          {/* 演播室背景墙方格 */}
          {Array.from({length: 12}).map((_, i) => (
            <line key={`v${i}`} x1={(W / 12) * i} y1={0} x2={(W / 12) * i} y2={H * 0.66} stroke="rgba(255,255,255,0.08)" strokeWidth={2} />
          ))}
          {Array.from({length: 6}).map((_, i) => (
            <line key={`h${i}`} x1={0} y1={(H * 0.66 / 6) * i} x2={W} y2={(H * 0.66 / 6) * i} stroke="rgba(255,255,255,0.08)" strokeWidth={2} />
          ))}
          {/* 地面 */}
          <polygon points={`0,${H * 0.66} ${W},${H * 0.66} ${W},${H} 0,${H}`} fill={moodProgress > 0.5 ? "#0d2a78" : "#2c3347"} />
          {Array.from({length: 8}).map((_, i) => {
            const y = H * 0.66 + Math.pow((i + 1) / 8, 1.6) * H * 0.34;
            return <line key={i} x1={0} y1={y} x2={W} y2={y} stroke="rgba(120,220,255,0.25)" strokeWidth={3} />;
          })}
        </svg>
      ) : null}

      {mode === "curtain" ? (
        <svg width={W} height={H} style={{position: "absolute", inset: 0}}>
          {/* 棋盘格地面透视 */}
          <polygon points={`0,${H * 0.64} ${W},${H * 0.64} ${W},${H} 0,${H}`} fill={moodProgress > 0.5 ? "#f6e7c8" : "#8a8794"} />
          {Array.from({length: 7}).map((_, r) => {
            const y0 = H * 0.64 + Math.pow(r / 7, 1.55) * H * 0.36;
            const y1 = H * 0.64 + Math.pow((r + 1) / 7, 1.55) * H * 0.36;
            const t0 = (y0 - H * 0.64) / (H * 0.36);
            const t1 = (y1 - H * 0.64) / (H * 0.36);
            return Array.from({length: 14}).map((__, c) => {
              const spread0 = 0.65 + t0 * 0.75;
              const spread1 = 0.65 + t1 * 0.75;
              const x00 = W / 2 + (c - 7) * (W / 14) * spread0 * 0.95;
              const x01 = W / 2 + (c - 6) * (W / 14) * spread0 * 0.95;
              const x10 = W / 2 + (c - 7) * (W / 14) * spread1 * 0.95;
              const x11 = W / 2 + (c - 6) * (W / 14) * spread1 * 0.95;
              if ((r + c) % 2 !== 0) return null;
              return (
                <polygon
                  key={`${r}-${c}`}
                  points={`${x00},${y0} ${x01},${y0} ${x11},${y1} ${x10},${y1}`}
                  fill={moodProgress > 0.5 ? "#241b33" : "#4f4c59"}
                />
              );
            });
          })}
          {/* 左右舞台幕布 */}
          {[0, 1].map((side) => {
            const pts = side === 0 ? `0,0 ${W * 0.24},0 ${W * 0.16},${H * 0.72} 0,${H * 0.85}` : `${W},0 ${W * 0.76},0 ${W * 0.84},${H * 0.72} ${W},${H * 0.85}`;
            return (
              <g key={side}>
                <polygon points={pts} fill={moodProgress > 0.5 ? "#c2182b" : "#5d3b47"} stroke="#2a0a12" strokeWidth={5} />
                {[0.04, 0.08, 0.12, 0.16].map((k, i) => (
                  <line
                    key={i}
                    x1={side === 0 ? W * k : W * (1 - k)}
                    y1={0}
                    x2={side === 0 ? W * (k + 0.04) : W * (0.96 - k)}
                    y2={H * 0.76}
                    stroke="rgba(0,0,0,0.28)"
                    strokeWidth={12}
                  />
                ))}
              </g>
            );
          })}
          {/* 顶部幕布帘头 */}
          <path
            d={`M0,0 H${W} V${H * 0.08} Q${W * 0.88},${H * 0.16} ${W * 0.75},${H * 0.09} Q${W * 0.62},${H * 0.16} ${W * 0.5},${H * 0.09} Q${W * 0.38},${H * 0.16} ${W * 0.25},${H * 0.09} Q${W * 0.12},${H * 0.16} 0,${H * 0.08} Z`}
            fill={moodProgress > 0.5 ? "#d61f32" : "#693e4d"}
            stroke="#2a0a12"
            strokeWidth={5}
          />
        </svg>
      ) : null}

      {mode === "shelf" ? (
        <svg width={W} height={H} style={{position: "absolute", inset: 0}}>
          {[0.20, 0.38, 0.56, 0.74].map((rowY, ri) => {
            const rng = seeded(77 + ri * 31);
            const items = [];
            let x = 20;
            while (x < W - 30) {
              const w = 38 + rng() * 46;
              const h = 48 + rng() * 46;
              const hueColors = ["#e63946", "#457b9d", "#ffb703", "#2a9d8f", "#f4a261", "#9b5de5", "#f15bb5"];
              const col = hueColors[Math.floor(rng() * hueColors.length)];
              items.push({x, w, h, col, kind: rng() > 0.5});
              x += w + 8 + rng() * 10;
            }
            return (
              <g key={ri}>
                {items.map((it, ii) =>
                  it.kind ? (
                    <rect key={ii} x={it.x} y={H * rowY - it.h} width={it.w} height={it.h} rx={6} fill={it.col} opacity={0.72} stroke="rgba(30,20,10,0.35)" strokeWidth={3} />
                  ) : (
                    <g key={ii} opacity={0.75}>
                      <rect x={it.x + it.w * 0.25} y={H * rowY - it.h - 12} width={it.w * 0.5} height={14} fill={it.col} />
                      <rect x={it.x} y={H * rowY - it.h} width={it.w} height={it.h} rx={10} fill={it.col} stroke="rgba(30,20,10,0.35)" strokeWidth={3} />
                    </g>
                  ),
                )}
                <rect x={0} y={H * rowY} width={W} height={14} fill="#7c4a21" stroke="#3a2110" strokeWidth={3} />
                <rect x={0} y={H * rowY + 14} width={W} height={14} fill="rgba(0,0,0,0.22)" />
              </g>
            );
          })}
          {moodProgress > 0.4 ? <rect x={0} y={0} width={W} height={H} fill="rgba(255,196,0,0.14)" /> : null}
        </svg>
      ) : null}

      {mode === "star" ? (
        <svg width={W} height={H} style={{position: "absolute", inset: 0}}>
          <defs>
            <radialGradient id="starGlow" cx="50%" cy="55%" r="55%">
              <stop offset="0%" stopColor={pal.rayBright} stopOpacity={0.5 * moodProgress} />
              <stop offset="100%" stopColor={pal.rayBright} stopOpacity={0} />
            </radialGradient>
          </defs>
          <rect x={0} y={0} width={W} height={H} fill="url(#starGlow)" />
          {Array.from({length: 48}).map((_, i) => {
            const rng = seeded(i * 71 + 5);
            const x = rng() * W;
            const y = rng() * H * 0.8;
            const r = 2 + rng() * 5;
            const op = 0.3 + 0.6 * Math.abs(Math.sin(frame * 0.06 + i));
            return <circle key={i} cx={x} cy={y} r={r} fill={i % 3 === 0 ? pal.accent : "#ffffff"} opacity={op} />;
          })}
        </svg>
      ) : null}

      {/* 闷场压暗冷灰层，亮场撤掉 */}
      {moodProgress < 0.99 ? <AbsoluteFill style={{backgroundColor: `rgba(30,36,52,${0.28 * (1 - moodProgress)})`}} /> : null}
    </AbsoluteFill>
  );
};

/** 演播台底座（公仔站正中台子上，道具也放在舞台地面） */
export const StagePlatform: React.FC<{width: number; height: number; accentColor: string; bright: number}> = ({
  width: W,
  height: H,
  accentColor,
}) => (
  <svg width={W} height={H} style={{position: "absolute", inset: 0, zIndex: 4}}>
    <defs>
      <radialGradient id="stageTop" cx="50%" cy="35%" r="65%">
        <stop offset="0%" stopColor="#fff7d6" />
        <stop offset="100%" stopColor={accentColor} />
      </radialGradient>
    </defs>
    {/* 底部大圆台 */}
    <ellipse cx={W / 2} cy={H * 0.885} rx={W * 0.36} ry={H * 0.052} fill="#5b1a14" stroke="#2a0906" strokeWidth={5} />
    <path
      d={`M${W * 0.14},${H * 0.865} V${H * 0.888} A${W * 0.36},${H * 0.052} 0 0 0 ${W * 0.86},${H * 0.888} V${H * 0.865} Z`}
      fill="#9e2519"
      stroke="#2a0906"
      strokeWidth={5}
    />
    <ellipse cx={W / 2} cy={H * 0.865} rx={W * 0.36} ry={H * 0.052} fill="url(#stageTop)" stroke="#2a0906" strokeWidth={5} />
  </svg>
);
