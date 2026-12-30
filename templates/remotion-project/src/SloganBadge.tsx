import React from "react";
import {interpolate} from "remotion";
import {fonts} from "./theme";
import {clamp, estimateTextWidth, frameOf} from "./shared";

export interface SloganBadgeProps {
  text: string;
  carrier: string;
  frame: number;
  startSec: number;
  fps: number;
  width: number;
  height: number;
  fontFamily: string;
}

const starPoints = (n: number, rx: number, ry: number, innerRatio: number, cx: number, cy: number): string => {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const ang = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 1 : innerRatio;
    pts.push(`${(cx + Math.cos(ang) * rx * r).toFixed(1)},${(cy + Math.sin(ang) * ry * r).toFixed(1)}`);
  }
  return pts.join(" ");
};

export const SloganBadge: React.FC<SloganBadgeProps> = ({
  text,
  carrier,
  frame,
  startSec,
  fps,
  width: W,
  height: H,
  fontFamily,
}) => {
  const startFrame = frameOf(startSec, fps);
  const localF = frame - startFrame;
  if (localF < 0) return null;

  const clampOpt = {extrapolateLeft: "clamp", extrapolateRight: "clamp"} as const;
  const popP = interpolate(localF, [0, 4, 7, 11], [0.25, 1.18, 0.94, 1], clampOpt);
  const rotEnter = interpolate(localF, [0, 7, 14], [-22, 8, 0], clampOpt);
  const pulse = 1 + Math.sin(localF * 0.32) * 0.028;
  const fontCss = fontFamily === "kuaile" ? fonts.kuaile : fonts.huangyou;

  // 吊牌铁链下垂物理摆动（随时间衰减）
  const chainSwing = carrier === "chain" ? -10 * Math.exp(-localF / 22) * Math.cos(localF * 0.42) : 0;
  const stampSlamScale = carrier === "stamp" ? interpolate(localF, [0, 4, 8], [2.4, 0.94, 1], clampOpt) : 1;

  const scale = (carrier === "chain" ? 1 : popP) * stampSlamScale * pulse;
  const rot = (carrier === "chain" ? chainSwing : rotEnter);

  const BW = carrier === "chain" || carrier === "ribbon" ? W * 0.74 : Math.min(W * 0.78, H * 1.05);
  const BH = carrier === "chain" ? H * 0.31 : H * 0.275;

  // 文字安全宽度按载体形状收缩（爆炸贴尖角处不挤字）
  const innerWFactor = carrier === "burst" ? 0.66 : carrier === "stamp" ? 0.72 : 0.80;
  const maxTextW = BW * innerWFactor;
  const baseFs = carrier === "stamp" ? BH * 0.50 : BH * 0.56;
  const estW = estimateTextWidth(text, baseFs);
  const fs = estW > maxTextW ? (baseFs * maxTextW) / estW : baseFs;

  const badgeTextColor =
    carrier === "stamp" || carrier === "neon" || carrier === "ribbon"
      ? "#fff7d6"
      : carrier === "flip"
        ? "#ffe84d"
        : carrier === "chain"
          ? "#c8102e"
          : "#c8102e";
  const badgeStroke = carrier === "stamp" || carrier === "neon" || carrier === "ribbon" || carrier === "flip" ? "#3a0808" : "#2a0a04";

  const textCenterYRatio =
    carrier === "chain" ? 0.615 : carrier === "ribbon" ? 0.50 : 0.50;

  const uid = `sb-${carrier}`;

  return (
    <div style={{position: "absolute", inset: 0, pointerEvents: "none", zIndex: 24}}>
      {/* 口号一出背后的放射星芒速度线（一闪即稳） */}
      {localF < 45 ? (
        <svg width={W} height={H} style={{position: "absolute", inset: 0, opacity: Math.max(0, 0.55 - localF * 0.012)}}>
          <g transform={`translate(${W / 2}, ${H * 0.28}) rotate(${localF * 0.8})`}>
            {Array.from({length: 24}).map((_, i) => {
              const a1 = (i / 24) * Math.PI * 2;
              const a2 = ((i + 0.42) / 24) * Math.PI * 2;
              const r0 = BH * 0.72;
              const r1 = BH * 1.45;
              return (
                <polygon
                  key={i}
                  points={`${Math.cos(a1) * r0},${Math.sin(a1) * r0} ${Math.cos(a1) * r1},${Math.sin(a1) * r1} ${Math.cos(a2) * r1},${Math.sin(a2) * r1}`}
                  fill="#fff9c4"
                />
              );
            })}
          </g>
        </svg>
      ) : null}

      <div
        style={{
          position: "absolute",
          left: (W - BW) / 2,
          top: H * 0.285 - BH / 2 - (carrier === "chain" ? BH * 0.06 : 0),
          width: BW,
          height: BH,
          transform: `rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`,
          filter: "drop-shadow(0 18px 0 rgba(40,8,4,0.30)) drop-shadow(0 26px 18px rgba(0,0,0,0.28))",
        }}
      >
        <svg width={BW} height={BH} viewBox="0 0 800 360" style={{position: "absolute", inset: 0, overflow: "visible"}}>
          <defs>
            <radialGradient id={`${uid}-burst`} cx="50%" cy="38%" r="65%">
              <stop offset="0%" stopColor="#fff59a" />
              <stop offset="65%" stopColor="#ffd400" />
              <stop offset="100%" stopColor="#ffab00" />
            </radialGradient>
            <linearGradient id={`${uid}-plaque`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fffef4" />
              <stop offset="100%" stopColor="#ffe599" />
            </linearGradient>
            <linearGradient id={`${uid}-chrome`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="30%" stopColor="#8b98ad" />
              <stop offset="52%" stopColor="#ffffff" />
              <stop offset="80%" stopColor="#64748b" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
            <linearGradient id={`${uid}-ribbon`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ff4d4d" />
              <stop offset="45%" stopColor="#d91424" />
              <stop offset="100%" stopColor="#9e0b16" />
            </linearGradient>
            <linearGradient id={`${uid}-metal`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#cbd5e1" />
              <stop offset="50%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
            <filter id={`${uid}-neonGlow`} x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="9" result="b1" />
              <feGaussianBlur in="SourceGraphic" stdDeviation="3" result="b2" />
              <feMerge>
                <feMergeNode in="b1" />
                <feMergeNode in="b2" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {carrier === "burst" && (
            <g>
              <polygon points={starPoints(18, 392, 172, 0.76, 400, 180)} fill="#2b0b05" stroke="#2b0b05" strokeWidth={22} strokeLinejoin="round" />
              <polygon points={starPoints(18, 386, 166, 0.76, 400, 180)} fill={`url(#${uid}-burst)`} stroke="#e31e24" strokeWidth={14} strokeLinejoin="round" />
              <polygon points={starPoints(18, 338, 142, 0.80, 400, 180)} fill="none" stroke="#d91e18" strokeWidth={4} strokeDasharray="14 9" opacity={0.7} />
            </g>
          )}

          {carrier === "chain" && (
            <g>
              {[235, 565].map((x, idx) => (
                <g key={idx}>
                  {Array.from({length: 5}).map((_, k) => (
                    <ellipse key={k} cx={x} cy={14 + k * 21} rx={k % 2 === 0 ? 13 : 8} ry={15} fill="none" stroke={`url(#${uid}-chrome)`} strokeWidth={7} />
                  ))}
                </g>
              ))}
              <rect x={64} y={108} width={672} height={236} rx={38} fill={`url(#${uid}-chrome)`} stroke="#3b2b20" strokeWidth={8} />
              <rect x={82} y={126} width={636} height={200} rx={26} fill={`url(#${uid}-plaque)`} stroke="#c8102e" strokeWidth={9} />
              <rect x={96} y={140} width={608} height={172} rx={18} fill="none" stroke="#d91e18" strokeWidth={3} strokeDasharray="12 8" />
              {[[108, 152], [692, 152], [108, 300], [692, 300]].map(([cx, cy], i) => (
                <circle key={i} cx={cx} cy={cy} r={9} fill={`url(#${uid}-metal)`} stroke="#475569" strokeWidth={3} />
              ))}
            </g>
          )}

          {carrier === "ribbon" && (
            <g>
              <polygon points="40,88 150,88 150,272 40,272 86,180" fill="#8e0c16" stroke="#3b0808" strokeWidth={7} strokeLinejoin="round" />
              <polygon points="760,88 650,88 650,272 760,272 714,180" fill="#8e0c16" stroke="#3b0808" strokeWidth={7} strokeLinejoin="round" />
              <polygon points="120,108 152,116 152,256 120,272" fill="#63080f" />
              <polygon points="680,108 648,116 648,256 680,272" fill="#63080f" />
              <path d="M90,74 H710 L700,96 L712,116 H688 V248 H112 V116 H88 L100,96 Z" fill={`url(#${uid}-ribbon)`} stroke="#3b0808" strokeWidth={8} strokeLinejoin="round" />
              <rect x={120} y={96} width={560} height={152} fill={`url(#${uid}-ribbon)`} stroke="#ffd700" strokeWidth={8} />
              <line x1={130} y1={108} x2={670} y2={108} stroke="#ff9d9d" strokeWidth={4} opacity={0.8} />
            </g>
          )}

          {carrier === "stamp" && (
            <g transform="rotate(-10 400 180)">
              <rect x={150} y={36} width={500} height={288} rx={38} fill="#d91e18" stroke="#2a0705" strokeWidth={10} />
              <rect x={170} y={56} width={460} height={248} rx={26} fill="none" stroke="#fff6e5" strokeWidth={11} />
              <rect x={186} y={72} width={428} height={216} rx={18} fill="none" stroke="#fff6e5" strokeWidth={3} strokeDasharray="22 7" opacity={0.85} />
            </g>
          )}

          {carrier === "flip" && (
            <g>
              <rect x={58} y={48} width={684} height={264} rx={26} fill="#23272f" stroke="#0d0f14" strokeWidth={10} />
              <rect x={76} y={66} width={648} height={228} rx={16} fill="#151821" stroke="#4b5563" strokeWidth={3} />
              {[216, 400, 584].map((x) => (
                <line key={x} x1={x} y1={68} x2={x} y2={292} stroke="#0b0d12" strokeWidth={8} />
              ))}
              <line x1={78} y1={180} x2={722} y2={180} stroke="#0b0d12" strokeWidth={7} opacity={0.75} />
              <rect x={36} y={162} width={18} height={36} rx={4} fill={`url(#${uid}-metal)`} />
              <rect x={746} y={162} width={18} height={36} rx={4} fill={`url(#${uid}-metal)`} />
              <line x1={90} y1={78} x2={710} y2={78} stroke="#64748b" strokeWidth={3} opacity={0.5} />
            </g>
          )}

          {carrier === "neon" && (
            <g>
              <rect x={54} y={48} width={692} height={264} rx={44} fill="#1c1030" stroke="#09040f" strokeWidth={10} />
              <rect x={76} y={70} width={648} height={220} rx={32} fill="none" stroke="#00f0ff" strokeWidth={10} filter={`url(#${uid}-neonGlow)`} />
              <rect x={92} y={86} width={616} height={188} rx={24} fill="none" stroke="#ff3ea5" strokeWidth={6} filter={`url(#${uid}-neonGlow)`} />
            </g>
          )}
        </svg>

        {/* 3D 圆角描边口号大字 */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transform: `translateY(${(textCenterYRatio - 0.5) * BH}px)`,
          }}
        >
          <svg width={BW} height={BH * 0.9} viewBox={`0 0 ${BW} ${BH * 0.9}`} style={{overflow: "visible"}}>
            <defs>
              <linearGradient id={`${uid}-txtGrad`} x1="0" y1="0" x2="0" y2="1">
                {carrier === "stamp" || carrier === "ribbon" || carrier === "neon" || carrier === "flip" ? (
                  <>
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="100%" stopColor={badgeTextColor} />
                  </>
                ) : (
                  <>
                    <stop offset="0%" stopColor="#ff3b1f" />
                    <stop offset="100%" stopColor="#d91424" />
                  </>
                )}
              </linearGradient>
            </defs>
            {carrier === "neon" ? (
              <text
                x={BW / 2}
                y={BH * 0.9 * 0.66}
                textAnchor="middle"
                fontFamily={fontCss}
                fontSize={fs}
                fill={badgeTextColor}
                stroke="#ffffff"
                strokeWidth={Math.max(2, fs * 0.03)}
                filter={`url(#${uid}-neonGlow)`}
              >
                {text}
              </text>
            ) : (
              <>
                {/* 外层深色投影厚边 */}
                <text
                  x={BW / 2}
                  y={BH * 0.9 * 0.66 + fs * 0.085}
                  textAnchor="middle"
                  fontFamily={fontCss}
                  fontSize={fs}
                  fill={badgeStroke}
                  stroke={badgeStroke}
                  strokeWidth={fs * 0.16}
                  strokeLinejoin="round"
                  paintOrder="stroke fill"
                >
                  {text}
                </text>
                {/* 奶白内衬边（把字从牌底托出来） */}
                {carrier !== "neon" ? (
                  <text
                    x={BW / 2}
                    y={BH * 0.9 * 0.66}
                    textAnchor="middle"
                    fontFamily={fontCss}
                    fontSize={fs}
                    fill="#fff8dc"
                    stroke="#fff8dc"
                    strokeWidth={fs * 0.105}
                    strokeLinejoin="round"
                    paintOrder="stroke fill"
                  >
                    {text}
                  </text>
                ) : null}
                <text
                  x={BW / 2}
                  y={BH * 0.9 * 0.66}
                  textAnchor="middle"
                  fontFamily={fontCss}
                  fontSize={fs}
                  fill={carrier === "stamp" || carrier === "ribbon" || carrier === "flip" || carrier === "neon" ? badgeTextColor : `url(#${uid}-txtGrad)`}
                  stroke={carrier === "stamp" || carrier === "ribbon" || carrier === "flip" || carrier === "neon" ? badgeTextColor : "#b90d1c"}
                  strokeWidth={carrier === "stamp" ? fs * 0.02 : fs * 0.012}
                  strokeLinejoin="round"
                  paintOrder="stroke fill"
                >
                  {text}
                </text>
              </>
            )}
          </svg>
        </div>
      </div>
    </div>
  );
};
