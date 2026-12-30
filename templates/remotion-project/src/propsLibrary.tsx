import React from "react";

export interface PropDrawProps {
  phase: "trouble" | "joy";
  frame: number;
}

export const PROP_ARCHETYPES = [
  "telephone",
  "fan",
  "cassette",
  "riceCooker",
  "thermos",
  "alarmClock",
  "tv",
  "camera",
  "sewingMachine",
  "typewriter",
  "calculator",
  "kettle",
  "gameConsole",
  "lamp",
  "iron",
  "productBox",
] as const;

export type PropArchetype = (typeof PROP_ARCHETYPES)[number];

const OUT = "#2b1d16";

const Defs: React.FC<{u: string}> = ({u}) => (
  <defs>
    <linearGradient id={`${u}-chrome`} x1="0" y1="0" x2="1" y2="0.4">
      <stop offset="0%" stopColor="#f8fafc" />
      <stop offset="26%" stopColor="#9aa7ba" />
      <stop offset="46%" stopColor="#ffffff" />
      <stop offset="70%" stopColor="#64748b" />
      <stop offset="100%" stopColor="#cbd5e1" />
    </linearGradient>
    <linearGradient id={`${u}-brass`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#fff3a6" />
      <stop offset="45%" stopColor="#e0a526" />
      <stop offset="100%" stopColor="#9c6a0d" />
    </linearGradient>
    <linearGradient id={`${u}-red`} x1="0" y1="0" x2="0.8" y2="1">
      <stop offset="0%" stopColor="#ff6b5e" />
      <stop offset="40%" stopColor="#e02424" />
      <stop offset="100%" stopColor="#8e1212" />
    </linearGradient>
    <linearGradient id={`${u}-cream`} x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0%" stopColor="#fffdf3" />
      <stop offset="60%" stopColor="#f0e4c8" />
      <stop offset="100%" stopColor="#cbb994" />
    </linearGradient>
    <linearGradient id={`${u}-green`} x1="0" y1="0" x2="0.5" y2="1">
      <stop offset="0%" stopColor="#6fc7a9" />
      <stop offset="50%" stopColor="#2f8a70" />
      <stop offset="100%" stopColor="#175444" />
    </linearGradient>
    <linearGradient id={`${u}-teal`} x1="0" y1="0" x2="0.5" y2="1">
      <stop offset="0%" stopColor="#55d6d2" />
      <stop offset="55%" stopColor="#169aa8" />
      <stop offset="100%" stopColor="#0b5668" />
    </linearGradient>
    <linearGradient id={`${u}-wood`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#c98b4b" />
      <stop offset="50%" stopColor="#9c5e2c" />
      <stop offset="100%" stopColor="#6a3b18" />
    </linearGradient>
    <linearGradient id={`${u}-dark`} x1="0" y1="0" x2="0.6" y2="1">
      <stop offset="0%" stopColor="#545d6e" />
      <stop offset="50%" stopColor="#2e3440" />
      <stop offset="100%" stopColor="#171b22" />
    </linearGradient>
    <linearGradient id={`${u}-glass`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#7dd3fc" />
      <stop offset="45%" stopColor="#1e3a8a" />
      <stop offset="100%" stopColor="#0f172a" />
    </linearGradient>
    <linearGradient id={`${u}-screen`} x1="0" y1="0" x2="0.3" y2="1">
      <stop offset="0%" stopColor="#d9f99d" />
      <stop offset="100%" stopColor="#65a30d" />
    </linearGradient>
  </defs>
);

const GroundShadow: React.FC<{cx?: number; cy?: number; rx?: number; ry?: number}> = ({cx = 200, cy = 332, rx = 135, ry = 16}) => (
  <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="rgba(25,12,6,0.28)" />
);

const Steam: React.FC<{on: boolean; x: number; y: number; frame: number}> = ({on, x, y, frame}) => {
  if (!on) return null;
  return (
    <g>
      {[0, 1, 2].map((i) => {
        const p = ((frame * 0.025 + i * 0.33) % 1);
        const cy = y - p * 80;
        const cx = x + Math.sin(p * 6 + i * 2) * 16 + (i - 1) * 18;
        return <circle key={i} cx={cx} cy={cy} r={12 + p * 16} fill="#ffffff" opacity={(1 - p) * 0.72} />;
      })}
    </g>
  );
};

const Sparkles: React.FC<{on: boolean; frame: number; points: [number, number][]}> = ({on, frame, points}) => {
  if (!on) return null;
  return (
    <g>
      {points.map(([x, y], i) => {
        const s = 0.75 + 0.35 * Math.sin(frame * 0.4 + i * 1.7);
        return (
          <path
            key={i}
            d={`M${x},${y - 16 * s} L${x + 4 * s},${y - 4 * s} L${x + 16 * s},${y} L${x + 4 * s},${y + 4 * s} L${x},${y + 16 * s} L${x - 4 * s},${y + 4 * s} L${x - 16 * s},${y} L${x - 4 * s},${y - 4 * s} Z`}
            fill="#fff59d"
            stroke={OUT}
            strokeWidth={2.5}
          />
        );
      })}
    </g>
  );
};

/** 单个道具内部绘制（viewBox 统一 0 0 400 360），用真实明暗、材质渐变、内描线与零件 */
export const PropArt: React.FC<{type: string; phase: "trouble" | "joy"; frame: number}> = ({type, phase, frame}) => {
  const u = React.useId().replace(/:/g, "");
  const joy = phase === "joy";
  const jitter = joy ? 0 : Math.sin(frame * 1.9) * 2.2;
  const url = (k: string) => `url(#${u}-${k})`;

  switch (type) {
    case "telephone": {
      const handLift = joy ? -26 - Math.sin(frame * 0.35) * 6 : jitter * 1.5;
      const handRot = joy ? -18 : jitter * 2.2;
      const dialRot = joy ? (frame * 9) % 300 : Math.sin(frame * 0.1) * 8;
      return (
        <g>
          <Defs u={u} />
          <GroundShadow />
          {/* 螺旋电话线 */}
          <path
            d={`M120,232 C50,250 46,318 108,320 C154,322 ${170 + (joy ? Math.sin(frame * 0.5) * 14 : 0)},304 142,286`}
            fill="none"
            stroke={OUT}
            strokeWidth={11}
            strokeLinecap="round"
          />
          <path
            d={`M120,232 C50,250 46,318 108,320 C154,322 ${170 + (joy ? Math.sin(frame * 0.5) * 14 : 0)},304 142,286`}
            fill="none"
            stroke="#b91c1c"
            strokeWidth={6}
            strokeDasharray="6 5"
            strokeLinecap="round"
          />
          {/* 机身底座 */}
          <path d="M96,198 L304,198 L338,312 Q340,324 324,324 L76,324 Q60,324 62,312 Z" fill={url("red")} stroke={OUT} strokeWidth={6} strokeLinejoin="round" />
          <path d="M108,212 L292,212 L312,302 L88,302 Z" fill="rgba(255,255,255,0.12)" stroke="#7f1d1d" strokeWidth={3} />
          {/* 拨盘 */}
          <g transform={`rotate(${dialRot.toFixed(1)} 200 264)`}>
            <circle cx={200} cy={264} r={54} fill={url("chrome")} stroke={OUT} strokeWidth={5} />
            <circle cx={200} cy={264} r={42} fill={url("cream")} stroke={OUT} strokeWidth={3} />
            {Array.from({length: 10}).map((_, i) => {
              const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
              return <circle key={i} cx={200 + Math.cos(a) * 32} cy={264 + Math.sin(a) * 32} r={7.5} fill="#3b1f1f" stroke={OUT} strokeWidth={2} />;
            })}
            <circle cx={200} cy={264} r={16} fill={url("chrome")} stroke={OUT} strokeWidth={3} />
          </g>
          <rect x={292} y={256} width={14} height={34} rx={5} transform="rotate(14 299 273)" fill={url("brass")} stroke={OUT} strokeWidth={3} />
          {/* 听筒（开心时翘起） */}
          <g transform={`translate(${handLift.toFixed(1)} 0) rotate(${handRot.toFixed(1)} 200 172)`}>
            <path
              d="M82,150 C70,150 62,162 66,182 C70,198 88,200 102,192 L112,174 L288,174 L298,192 C312,200 330,198 334,182 C338,162 330,150 318,150 C260,128 140,128 82,150 Z"
              fill={url("red")}
              stroke={OUT}
              strokeWidth={6}
              strokeLinejoin="round"
            />
            <path d="M108,148 C156,134 244,134 292,148" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth={6} strokeLinecap="round" />
            <rect x={72} y={174} width={32} height={22} rx={6} fill="#7f1d1d" stroke={OUT} strokeWidth={3} />
            <rect x={296} y={174} width={32} height={22} rx={6} fill="#7f1d1d" stroke={OUT} strokeWidth={3} />
          </g>
          <Sparkles on={joy} frame={frame} points={[[72, 108], [334, 112]]} />
        </g>
      );
    }

    case "fan": {
      const speed = joy ? 42 : 7;
      const ang = (frame * speed) % 360;
      const gust = joy ? (frame * 18) % 70 : 0;
      return (
        <g>
          <Defs u={u} />
          <GroundShadow />
          {/* 底座 */}
          <path d="M126,294 Q200,278 274,294 L292,322 Q294,328 280,328 L120,328 Q106,328 108,322 Z" fill={url("green")} stroke={OUT} strokeWidth={6} />
          <ellipse cx={200} cy={296} rx={74} ry={14} fill="#3da58b" stroke={OUT} strokeWidth={4} />
          <rect x={158} y={298} width={84} height={16} rx={6} fill={url("cream")} stroke={OUT} strokeWidth={3} />
          {[176, 196, 216, 236].map((x, i) => (
            <rect key={x} x={x - 6} y={302} width={12} height={8} rx={2} fill={i === (Math.floor(frame / 14) % 4) && joy ? "#e02424" : "#475569"} />
          ))}
          {/* 支柱与电机 */}
          <rect x={188} y={232} width={24} height={64} rx={5} fill={url("chrome")} stroke={OUT} strokeWidth={4} />
          <rect x={168} y={122} width={72} height={112} rx={32} fill={url("green")} stroke={OUT} strokeWidth={6} />
          <path d="M186,136 V216" stroke="rgba(255,255,255,0.45)" strokeWidth={7} strokeLinecap="round" />
          {/* 扇叶 */}
          <g transform={`rotate(${ang.toFixed(1)} 200 176)`} opacity={joy ? 0.82 : 0.96}>
            {[0, 120, 240].map((a) => (
              <path
                key={a}
                d="M200,176 C236,138 274,138 274,162 C274,188 232,192 200,176 Z"
                fill="#f8fafc"
                stroke={OUT}
                strokeWidth={4}
                transform={`rotate(${a} 200 176)`}
              />
            ))}
          </g>
          {joy ? <circle cx={200} cy={176} r={88} fill="rgba(255,255,255,0.16)" /> : null}
          {/* 铁丝护网（内外多圈 + 辐条） */}
          {[98, 82, 64, 46, 28].map((r) => (
            <circle key={r} cx={200} cy={176} r={r} fill="none" stroke={url("chrome")} strokeWidth={4.5} />
          ))}
          {[98, 82, 64].map((r) => (
            <circle key={`o${r}`} cx={200} cy={176} r={r} fill="none" stroke={OUT} strokeWidth={1.5} opacity={0.6} />
          ))}
          {Array.from({length: 16}).map((_, i) => {
            const a = (i / 16) * Math.PI * 2;
            return <line key={i} x1={200 + Math.cos(a) * 20} y1={176 + Math.sin(a) * 20} x2={200 + Math.cos(a) * 98} y2={176 + Math.sin(a) * 98} stroke={OUT} strokeWidth={2.4} />;
          })}
          <circle cx={200} cy={176} r={98} fill="none" stroke={OUT} strokeWidth={6} />
          <circle cx={200} cy={176} r={22} fill={url("green")} stroke={OUT} strokeWidth={5} />
          <circle cx={200} cy={176} r={8} fill={url("brass")} stroke={OUT} strokeWidth={2.5} />
          {/* 开心时吹出的风线 */}
          {joy ? (
            <g stroke="#e0f2fe" strokeWidth={5} strokeLinecap="round" fill="none" opacity={0.85}>
              {[0, 1, 2].map((i) => (
                <path key={i} d={`M${312 + ((gust + i * 23) % 50)},${140 + i * 32} q28,-12 52,0`} />
              ))}
            </g>
          ) : null}
        </g>
      );
    }

    case "cassette": {
      const spin = (frame * (joy ? 16 : 4)) % 360;
      return (
        <g>
          <Defs u={u} />
          <GroundShadow cy={326} rx={168} />
          {/* 提手与拉杆天线 */}
          <line x1={286} y1={100} x2={356} y2={18} stroke={OUT} strokeWidth={9} strokeLinecap="round" />
          <line x1={286} y1={100} x2={356} y2={18} stroke={url("chrome")} strokeWidth={5} strokeLinecap="round" />
          <circle cx={356} cy={18} r={7} fill={url("chrome")} stroke={OUT} strokeWidth={3} />
          <path d="M104,112 V66 H296 V112" fill="none" stroke={OUT} strokeWidth={20} strokeLinejoin="round" />
          <path d="M104,112 V66 H296 V112" fill="none" stroke={url("dark")} strokeWidth={12} strokeLinejoin="round" />
          {/* 机身 */}
          <rect x={36} y={106} width={328} height={214} rx={20} fill={url("chrome")} stroke={OUT} strokeWidth={6} />
          <rect x={48} y={118} width={304} height={62} rx={8} fill={url("dark")} stroke={OUT} strokeWidth={3} />
          {/* 调频刻度盘 */}
          <rect x={60} y={128} width={196} height={26} rx={4} fill="#fef3c7" stroke={OUT} strokeWidth={2.5} />
          {Array.from({length: 17}).map((_, i) => (
            <line key={i} x1={70 + i * 11} y1={132} x2={70 + i * 11} y2={i % 4 === 0 ? 146 : 140} stroke={OUT} strokeWidth={2} />
          ))}
          <line x1={84 + ((frame * 3) % 160)} y1={126} x2={84 + ((frame * 3) % 160)} y2={156} stroke="#ef4444" strokeWidth={5} />
          {[278, 316].map((x) => (
            <circle key={x} cx={x} cy={142} r={15} fill={url("chrome")} stroke={OUT} strokeWidth={3.5} />
          ))}
          {/* 双喇叭 */}
          {[104, 296].map((cx) => (
            <g key={cx}>
              <rect x={cx - 50} y={192} width={100} height={104} rx={12} fill="#1f2937" stroke={OUT} strokeWidth={4} />
              <circle cx={cx} cy={244} r={40} fill={url("dark")} stroke={OUT} strokeWidth={4} />
              <circle cx={cx} cy={244} r={28} fill="#111827" stroke="#4b5563" strokeWidth={4} />
              <circle cx={cx} cy={244} r={13} fill={url("chrome")} stroke={OUT} strokeWidth={3} />
              <circle cx={cx - 30} cy={212} r={3} fill="#9ca3af" />
              <circle cx={cx + 30} cy={212} r={3} fill="#9ca3af" />
              <circle cx={cx - 30} cy={276} r={3} fill="#9ca3af" />
              <circle cx={cx + 30} cy={276} r={3} fill="#9ca3af" />
            </g>
          ))}
          {/* 磁带仓 */}
          <rect x={164} y={188} width={72} height={84} rx={6} fill="#111827" stroke={OUT} strokeWidth={4} />
          <rect x={170} y={196} width={60} height={44} rx={4} fill="#f59e0b" opacity={0.88} stroke={OUT} strokeWidth={2} />
          {[182, 218].map((cx) => (
            <g key={cx} transform={`rotate(${spin.toFixed(1)} ${cx} 218)`}>
              <circle cx={cx} cy={218} r={13} fill="#fef3c7" stroke={OUT} strokeWidth={2.5} />
              {[0, 120, 240].map((a) => (
                <rect key={a} x={cx - 2} y={205} width={4} height={8} fill={OUT} transform={`rotate(${a} ${cx} 218)`} />
              ))}
            </g>
          ))}
          {/* 按键排 */}
          {[168, 186, 204, 222, 240].map((x, i) => (
            <rect key={x} x={x} y={272} width={14} height={18} rx={3} fill={i === 2 && joy ? "#ef4444" : "#cbd5e1"} stroke={OUT} strokeWidth={2.5} />
          ))}
        </g>
      );
    }

    case "riceCooker": {
      const lidLift = joy ? Math.abs(Math.sin(frame * 0.16)) * -12 : jitter;
      return (
        <g>
          <Defs u={u} />
          <GroundShadow />
          <Steam on={joy} x={200} y={104} frame={frame} />
          {/* 电源线 */}
          <path d="M298,286 C358,292 366,326 338,326" fill="none" stroke={OUT} strokeWidth={8} strokeLinecap="round" />
          {/* 锅体 */}
          <rect x={82} y={136} width={236} height={184} rx={30} fill={url("cream")} stroke={OUT} strokeWidth={6} />
          <path d="M92,174 H308 M90,262 H310" stroke="#b8a582" strokeWidth={4} />
          {/* 红色印花装饰条 */}
          <rect x={86} y={180} width={228} height={30} fill={url("red")} opacity={0.92} />
          {[120, 150, 250, 280].map((x) => (
            <circle key={x} cx={x} cy={195} r={9} fill="#ffd166" stroke={OUT} strokeWidth={2} />
          ))}
          {/* 控制面板 */}
          <rect x={152} y={222} width={96} height={82} rx={14} fill="#2d241f" stroke={OUT} strokeWidth={4} />
          <circle cx={178} cy={244} r={8} fill={joy ? "#4ade80" : "#ef4444"} stroke={OUT} strokeWidth={2} />
          <circle cx={220} cy={244} r={8} fill={joy ? "#fbbf24" : "#78350f"} stroke={OUT} strokeWidth={2} />
          <rect x={176} y={266} width={48} height={26} rx={6} fill={url("chrome")} stroke={OUT} strokeWidth={3.5} />
          {/* 锅盖提手 */}
          <g transform={`translate(0 ${lidLift.toFixed(1)})`}>
            <ellipse cx={200} cy={138} rx={118} ry={22} fill={url("chrome")} stroke={OUT} strokeWidth={5} />
            <path d="M94,136 Q98,86 200,86 Q302,86 306,136 Z" fill={url("cream")} stroke={OUT} strokeWidth={6} />
            <rect x={172} y={64} width={56} height={24} rx={10} fill="#2d241f" stroke={OUT} strokeWidth={4} />
            <path d="M126,108 Q160,94 212,96" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth={6} strokeLinecap="round" />
          </g>
          {/* 两侧把手 */}
          <rect x={62} y={154} width={24} height={48} rx={8} fill="#2d241f" stroke={OUT} strokeWidth={4} />
          <rect x={314} y={154} width={24} height={48} rx={8} fill="#2d241f" stroke={OUT} strokeWidth={4} />
          <Sparkles on={joy} frame={frame} points={[[72, 102], [334, 92]]} />
        </g>
      );
    }

    case "thermos": {
      return (
        <g>
          <Defs u={u} />
          <GroundShadow cx={190} rx={95} />
          <Steam on={joy} x={190} y={66} frame={frame} />
          {/* 侧边提手 */}
          <path d="M242,120 C304,116 308,210 252,216" fill="none" stroke={OUT} strokeWidth={18} strokeLinecap="round" />
          <path d="M242,120 C304,116 308,210 252,216" fill="none" stroke={url("chrome")} strokeWidth={10} strokeLinecap="round" />
          {/* 瓶身铁皮印花 */}
          <path d="M130,106 L250,106 L264,314 Q265,326 248,326 L132,326 Q115,326 116,314 Z" fill={url("red")} stroke={OUT} strokeWidth={6} strokeLinejoin="round" />
          <rect x={124} y={138} width={132} height={10} fill={url("brass")} />
          <rect x={120} y={292} width={140} height={10} fill={url("brass")} />
          {/* 牡丹花印花 */}
          {[[172, 198, 1], [222, 248, 0.7]].map(([cx, cy, s], i) => (
            <g key={i} transform={`translate(${cx} ${cy}) scale(${s})`}>
              {[0, 60, 120, 180, 240, 300].map((a) => (
                <ellipse key={a} cx={0} cy={-17} rx={13} ry={19} fill="#ffd6de" stroke="#9e1b32" strokeWidth={2.5} transform={`rotate(${a})`} />
              ))}
              <circle cx={0} cy={0} r={10} fill="#ffd700" stroke={OUT} strokeWidth={2.5} />
            </g>
          ))}
          <path d="M136,122 L142,284" stroke="rgba(255,255,255,0.4)" strokeWidth={8} strokeLinecap="round" />
          {/* 瓶颈与不锈钢塞盖 */}
          <rect x={144} y={88} width={92} height={20} rx={4} fill={url("chrome")} stroke={OUT} strokeWidth={4} />
          <g transform={`rotate(${joy ? -22 : jitter} 190 86)`}>
            <path d="M148,88 L154,36 Q190,28 226,36 L232,88 Z" fill={url("chrome")} stroke={OUT} strokeWidth={5} strokeLinejoin="round" />
            <ellipse cx={190} cy={36} rx={36} ry={10} fill="#f8fafc" stroke={OUT} strokeWidth={4} />
            <line x1={162} y1={56} x2={218} y2={56} stroke="#64748b" strokeWidth={3} />
          </g>
        </g>
      );
    }

    case "alarmClock": {
      const bellShake = joy || !joy ? Math.sin(frame * (joy ? 1.4 : 2.2)) * (joy ? 7 : 4) : 0;
      const secAng = (frame * 14) % 360;
      return (
        <g>
          <Defs u={u} />
          <GroundShadow rx={105} />
          {/* 支脚 */}
          <path d="M126,276 L110,320 L132,320 L146,282 Z" fill={url("brass")} stroke={OUT} strokeWidth={5} />
          <path d="M274,276 L290,320 L268,320 L254,282 Z" fill={url("brass")} stroke={OUT} strokeWidth={5} />
          {/* 双铃铛 */}
          <g transform={`rotate(${bellShake.toFixed(1)} 200 160)`}>
            <path d="M74,112 C64,68 122,40 154,74 Z" fill={url("brass")} stroke={OUT} strokeWidth={5} strokeLinejoin="round" />
            <path d="M326,112 C336,68 278,40 246,74 Z" fill={url("brass")} stroke={OUT} strokeWidth={5} strokeLinejoin="round" />
            <line x1={96} y1={66} x2={76} y2={42} stroke={OUT} strokeWidth={7} strokeLinecap="round" />
            <line x1={304} y1={66} x2={324} y2={42} stroke={OUT} strokeWidth={7} strokeLinecap="round" />
            <line x1={200} y1={62} x2={200} y2={34 + Math.abs(bellShake)} stroke={OUT} strokeWidth={8} strokeLinecap="round" />
            <circle cx={200} cy={30 + Math.abs(bellShake)} r={11} fill={url("chrome")} stroke={OUT} strokeWidth={4} />
          </g>
          {/* 表壳 */}
          <circle cx={200} cy={188} r={98} fill={url("teal")} stroke={OUT} strokeWidth={7} />
          <circle cx={200} cy={188} r={78} fill="#fffbeb" stroke={OUT} strokeWidth={5} />
          <circle cx={200} cy={188} r={70} fill="none" stroke="#d97706" strokeWidth={2} />
          {Array.from({length: 12}).map((_, i) => {
            const a = (i / 12) * Math.PI * 2;
            const r0 = i % 3 === 0 ? 54 : 60;
            return <line key={i} x1={200 + Math.cos(a) * r0} y1={188 + Math.sin(a) * r0} x2={200 + Math.cos(a) * 66} y2={188 + Math.sin(a) * 66} stroke={OUT} strokeWidth={i % 3 === 0 ? 5 : 3} strokeLinecap="round" />;
          })}
          {/* 指针 */}
          <line x1={200} y1={188} x2={164} y2={162} stroke={OUT} strokeWidth={8} strokeLinecap="round" />
          <line x1={200} y1={188} x2={238} y2={136} stroke={OUT} strokeWidth={6} strokeLinecap="round" />
          <line
            x1={200}
            y1={188}
            x2={200 + Math.cos((secAng * Math.PI) / 180 - Math.PI / 2) * 62}
            y2={188 + Math.sin((secAng * Math.PI) / 180 - Math.PI / 2) * 62}
            stroke="#e02424"
            strokeWidth={3.5}
            strokeLinecap="round"
          />
          <circle cx={200} cy={188} r={7} fill={url("brass")} stroke={OUT} strokeWidth={3} />
          <path d="M146,142 A68,68 0 0 1 190,122" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth={6} strokeLinecap="round" />
          <Sparkles on={joy} frame={frame} points={[[62, 146], [340, 152]]} />
        </g>
      );
    }

    case "tv": {
      return (
        <g>
          <Defs u={u} />
          <GroundShadow rx={150} />
          {/* 兔耳天线 */}
          <line x1={192} y1={82} x2={124} y2={14} stroke={OUT} strokeWidth={8} strokeLinecap="round" />
          <line x1={192} y1={82} x2={124} y2={14} stroke={url("chrome")} strokeWidth={4} strokeLinecap="round" />
          <line x1={208} y1={82} x2={286} y2={20} stroke={OUT} strokeWidth={8} strokeLinecap="round" />
          <line x1={208} y1={82} x2={286} y2={20} stroke={url("chrome")} strokeWidth={4} strokeLinecap="round" />
          <rect x={170} y={74} width={60} height={16} rx={6} fill={url("dark")} stroke={OUT} strokeWidth={3} />
          {/* 木壳机身 */}
          <rect x={40} y={88} width={320} height={222} rx={20} fill={url("wood")} stroke={OUT} strokeWidth={7} />
          {[110, 136, 284, 298].map((y) => (
            <line key={y} x1={46} y1={y} x2={66} y2={y} stroke="#5c3114" strokeWidth={2} />
          ))}
          {/* 显像管边框 */}
          <rect x={60} y={106} width={222} height={182} rx={24} fill="#241d18" stroke={OUT} strokeWidth={5} />
          <rect x={74} y={120} width={194} height={154} rx={32} fill={joy ? "#38bdf8" : "#64748b"} stroke={OUT} strokeWidth={4} />
          {/* 屏幕里的小节目画面：彩条测试图或开心光芒 */}
          {joy ? (
            <g>
              <circle cx={171} cy={197} r={52} fill="#fde047" opacity={0.8} />
              <circle cx={171} cy={197} r={32} fill="#ef4444" />
              <path d="M155,195 L166,207 L190,182" fill="none" stroke="#ffffff" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          ) : (
            <g opacity={0.85}>
              {["#f8fafc", "#fde047", "#22d3ee", "#4ade80", "#f472b6", "#ef4444", "#3b82f6"].map((c, i) => (
                <rect key={i} x={80 + i * 26} y={126} width={26} height={140} fill={c} opacity={0.65} />
              ))}
            </g>
          )}
          {/* 玻璃反光 */}
          <ellipse cx={120} cy={152} rx={44} ry={18} transform="rotate(-24 120 152)" fill="rgba(255,255,255,0.38)" />
          {/* 右侧调台旋钮与喇叭格栅 */}
          {[132, 178].map((cy) => (
            <g key={cy}>
              <circle cx={316} cy={cy} r={18} fill={url("chrome")} stroke={OUT} strokeWidth={4} />
              <line x1={316} y1={cy} x2={316 + (cy === 132 ? 12 : -10)} y2={cy - 12} stroke={OUT} strokeWidth={4} strokeLinecap="round" />
            </g>
          ))}
          {Array.from({length: 6}).map((_, i) => (
            <rect key={i} x={298} y={214 + i * 10} width={36} height={5} rx={2.5} fill="#3a2312" />
          ))}
          {/* 机脚 */}
          <rect x={72} y={308} width={28} height={20} rx={4} fill={OUT} />
          <rect x={300} y={308} width={28} height={20} rx={4} fill={OUT} />
        </g>
      );
    }

    case "camera": {
      const flashOn = joy && Math.floor(frame / 9) % 4 === 0;
      return (
        <g>
          <Defs u={u} />
          <GroundShadow />
          <rect x={84} y={130} width={24} height={22} rx={4} fill={url("chrome")} stroke={OUT} strokeWidth={3} />
          <rect x={292} y={130} width={24} height={22} rx={4} fill={url("chrome")} stroke={OUT} strokeWidth={3} />
          {/* 银色顶盖与军舰部 */}
          <path d="M56,154 L68,128 H332 L344,154 Z" fill={url("chrome")} stroke={OUT} strokeWidth={5} strokeLinejoin="round" />
          <path d="M156,128 L174,94 H226 L244,128 Z" fill={url("chrome")} stroke={OUT} strokeWidth={5} strokeLinejoin="round" />
          <rect x={80} y={112} width={38} height={16} rx={4} fill={url("chrome")} stroke={OUT} strokeWidth={3} />
          <rect x={282} y={110} width={34} height={18} rx={3} fill={url("dark")} stroke={OUT} strokeWidth={3} />
          {/* 黑色皮革机身 */}
          <rect x={52} y={154} width={296} height={146} rx={16} fill={url("dark")} stroke={OUT} strokeWidth={6} />
          {Array.from({length: 12}).map((_, i) => (
            <line key={i} x1={62 + i * 24} y1={158} x2={48 + i * 24} y2={196} stroke="rgba(255,255,255,0.07)" strokeWidth={4} />
          ))}
          <rect x={52} y={154} width={296} height={16} fill={url("chrome")} stroke={OUT} strokeWidth={3} />
          <rect x={188} y={170} width={24} height={14} rx={2} fill="#ef4444" stroke={OUT} strokeWidth={2.5} />
          <rect x={268} y={174} width={44} height={28} rx={5} fill={url("glass")} stroke={OUT} strokeWidth={4} />
          {/* 多层镜头 */}
          <circle cx={184} cy={228} r={68} fill={url("chrome")} stroke={OUT} strokeWidth={6} />
          <circle cx={184} cy={228} r={56} fill={url("dark")} stroke={OUT} strokeWidth={4} />
          <circle cx={184} cy={228} r={44} fill={url("chrome")} stroke={OUT} strokeWidth={4} />
          <circle cx={184} cy={228} r={35} fill={url("glass")} stroke={OUT} strokeWidth={4} />
          <ellipse cx={170} cy={214} rx={14} ry={7} transform="rotate(-35 170 214)" fill="rgba(255,255,255,0.65)" />
          <circle cx={198} cy={242} r={8} fill="#a855f7" opacity={0.6} />
          {flashOn ? <Sparkles on={true} frame={frame} points={[[286, 180], [184, 130]]} /> : null}
        </g>
      );
    }

    case "sewingMachine": {
      const needleY = joy ? Math.sin(frame * 1.8) * 16 : Math.sin(frame * 0.35) * 5;
      const wheelRot = frame * (joy ? 16 : 3);
      return (
        <g>
          <Defs u={u} />
          <GroundShadow cy={322} rx={168} />
          {/* 木质底板与抽屉 */}
          <rect x={36} y={286} width={328} height={38} rx={6} fill={url("wood")} stroke={OUT} strokeWidth={6} />
          <rect x={56} y={296} width={84} height={18} rx={4} fill="#6a3b18" stroke={OUT} strokeWidth={3} />
          <circle cx={98} cy={305} r={4} fill={url("brass")} />
          {/* 黑色铸铁机身 */}
          <path
            d="M98,282 L98,142 Q98,92 152,92 L262,92 Q306,92 306,134 L306,258 L284,258 L284,154 L150,154 L150,282 Z"
            fill={url("dark")}
            stroke={OUT}
            strokeWidth={6}
            strokeLinejoin="round"
          />
          {/* 金色贴花卷草纹 */}
          <path d="M122,116 C156,102 236,102 276,118 M114,196 V256 M114,222 q18,-14 26,0 q-14,14 -26,4" fill="none" stroke={url("brass")} strokeWidth={4} strokeLinecap="round" />
          <path d="M120,134 H268" stroke="#ffd700" strokeWidth={2} opacity={0.7} />
          {/* 手轮 */}
          <g transform={`rotate(${wheelRot.toFixed(1)} 308 132)`}>
            <circle cx={308} cy={132} r={28} fill={url("dark")} stroke={OUT} strokeWidth={5} />
            <circle cx={308} cy={132} r={18} fill="none" stroke={url("brass")} strokeWidth={3} />
            <line x1={308} y1={108} x2={308} y2={156} stroke={OUT} strokeWidth={4} />
            <line x1={284} y1={132} x2={332} y2={132} stroke={OUT} strokeWidth={4} />
          </g>
          {/* 针杆、压脚、针板 */}
          <rect x={114} y={152} width={14} height={88 + needleY} fill={url("chrome")} stroke={OUT} strokeWidth={3} />
          <line x1={121} y1={232 + needleY} x2={121} y2={268 + needleY * 0.3} stroke={OUT} strokeWidth={4} />
          <path d="M136,250 V274 H154" fill="none" stroke={url("chrome")} strokeWidth={7} strokeLinejoin="round" />
          <rect x={86} y={276} width={82} height={10} rx={2} fill={url("chrome")} stroke={OUT} strokeWidth={2.5} />
          {/* 线轴 */}
          <line x1={176} y1={92} x2={176} y2={62} stroke={OUT} strokeWidth={4} />
          <rect x={160} y={50} width={32} height={28} rx={4} fill={joy ? "#e02424" : "#f8fafc"} stroke={OUT} strokeWidth={3} />
          <path d={`M176,50 C206,42 216,130 121,206`} fill="none" stroke={joy ? "#fca5a5" : "#e2e8f0"} strokeWidth={2} />
        </g>
      );
    }

    case "typewriter": {
      const paperRise = joy ? ((frame * 3) % 26) : 0;
      return (
        <g>
          <Defs u={u} />
          <GroundShadow cy={322} rx={172} />
          {/* 卷纸与纸架 */}
          <g transform={`translate(0 ${-paperRise.toFixed(1)})`}>
            <rect x={112} y={36} width={176} height={112} rx={4} fill="#fffbeb" stroke={OUT} strokeWidth={5} />
            {[58, 74, 90, 106].map((y, i) => (
              <line key={y} x1={128} y1={y} x2={i === 2 && joy ? 232 : 266} y2={y} stroke="#334155" strokeWidth={4} strokeDasharray="14 5" />
            ))}
          </g>
          {/* 滑架 */}
          <rect x={44} y={126} width={312} height={26} rx={6} fill={url("chrome")} stroke={OUT} strokeWidth={5} />
          <rect x={30} y={124} width={28} height={28} rx={6} fill={OUT} />
          <rect x={342} y={124} width={28} height={28} rx={6} fill={OUT} />
          {/* 机身 */}
          <path d="M68,150 H332 L360,300 Q362,316 344,316 H56 Q38,316 40,300 Z" fill={url("green")} stroke={OUT} strokeWidth={6} strokeLinejoin="round" />
          <ellipse cx={150} cy={164} rx={28} ry={12} fill="#1f2937" stroke={OUT} strokeWidth={3} />
          <ellipse cx={250} cy={164} rx={28} ry={12} fill="#1f2937" stroke={OUT} strokeWidth={3} />
          <rect x={92} y={176} width={216} height={18} rx={6} fill="#1f2937" stroke={OUT} strokeWidth={3} />
          {/* 圆形键帽阵列 */}
          {[0, 1, 2, 3].map((row) => {
            const n = row === 3 ? 7 : 9;
            const startX = 200 - ((n - 1) * 30) / 2;
            const y = 204 + row * 25;
            return Array.from({length: n}).map((_, k) => (
              <circle key={`${row}-${k}`} cx={startX + k * 30} cy={y} r={10} fill={url("cream")} stroke={OUT} strokeWidth={3} />
            ));
          })}
          <rect x={128} y={300} width={144} height={11} rx={5} fill={url("chrome")} stroke={OUT} strokeWidth={3} />
        </g>
      );
    }

    case "calculator": {
      return (
        <g>
          <Defs u={u} />
          <GroundShadow />
          <g transform="rotate(-6 200 200)">
            <rect x={98} y={58} width={204} height={268} rx={24} fill={url("cream")} stroke={OUT} strokeWidth={6} />
            <rect x={112} y={72} width={176} height={24} rx={5} fill="#3f3f46" stroke={OUT} strokeWidth={3} />
            <rect x={124} y={106} width={152} height={56} rx={8} fill={url("screen")} stroke={OUT} strokeWidth={5} />
            {/* 液晶段码条（纯图形，不造字） */}
            {[0, 1, 2, 3].map((i) => (
              <rect key={i} x={138 + i * 34} y={118} width={22} height={32} rx={3} fill={joy ? "#365314" : "#4d7c0f"} opacity={0.8} />
            ))}
            {Array.from({length: 5}).map((_, r) =>
              Array.from({length: 4}).map((__, c) => (
                <rect
                  key={`${r}-${c}`}
                  x={124 + c * 39}
                  y={176 + r * 28}
                  width={30}
                  height={20}
                  rx={5}
                  fill={c === 3 ? (joy ? "#f97316" : "#dc2626") : c === 0 ? "#475569" : "#1f2937"}
                  stroke={OUT}
                  strokeWidth={2.5}
                />
              )),
            )}
          </g>
          <Sparkles on={joy} frame={frame} points={[[90, 74], [316, 84]]} />
        </g>
      );
    }

    case "kettle": {
      return (
        <g>
          <Defs u={u} />
          <GroundShadow />
          <Steam on={joy} x={96} y={128} frame={frame} />
          {/* 提把 */}
          <path d="M136,136 C108,66 284,66 264,136" fill="none" stroke={OUT} strokeWidth={22} strokeLinecap="round" />
          <path d="M136,136 C108,66 284,66 264,136" fill="none" stroke="#2d241f" strokeWidth={13} strokeLinecap="round" />
          {/* 壶身搪瓷 */}
          <path d="M124,128 H276 L302,304 Q304,322 284,322 H116 Q96,322 98,304 Z" fill="#f8fafc" stroke={OUT} strokeWidth={6} strokeLinejoin="round" />
          <path d="M100,292 H300 L302,304 Q304,322 284,322 H116 Q96,322 98,304 Z" fill={url("teal")} stroke={OUT} strokeWidth={4} />
          {/* 壶嘴 */}
          <path d="M128,152 L76,112 L66,126 L114,204 Z" fill="#f8fafc" stroke={OUT} strokeWidth={6} strokeLinejoin="round" />
          <line x1={66} y1={126} x2={76} y2={112} stroke="#1d4ed8" strokeWidth={5} />
          {/* 红蓝搪瓷花饰 */}
          {[160, 200, 240].map((x, i) => (
            <g key={x}>
              <circle cx={x} cy={216} r={14} fill="#ef4444" stroke="#1d4ed8" strokeWidth={3} />
              <circle cx={x} cy={216} r={5} fill="#fde047" />
              <path d={`M${x},${230 + i * 2} q-8,16 -18,18`} stroke="#16a34a" strokeWidth={4} fill="none" />
            </g>
          ))}
          {/* 壶盖 */}
          <ellipse cx={200} cy={128} rx={76} ry={14} fill={url("chrome")} stroke={OUT} strokeWidth={5} />
          <circle cx={200} cy={112} r={12} fill="#2d241f" stroke={OUT} strokeWidth={4} />
          <path d="M132,158 L114,274" stroke="rgba(148,163,184,0.55)" strokeWidth={9} strokeLinecap="round" />
        </g>
      );
    }

    case "gameConsole": {
      return (
        <g>
          <Defs u={u} />
          <GroundShadow cy={314} rx={168} />
          {/* 游戏卡带 */}
          <g transform={`translate(0 ${joy ? -Math.abs(Math.sin(frame * 0.2)) * 34 : 0})`}>
            <path d="M152,64 H248 L256,132 H144 Z" fill="#1f2937" stroke={OUT} strokeWidth={5} strokeLinejoin="round" />
            <rect x={164} y={76} width={72} height={40} rx={4} fill={url("red")} stroke={OUT} strokeWidth={3} />
          </g>
          {/* 红白机主机 */}
          <path d="M44,144 H356 L366,230 L334,268 H66 L34,230 Z" fill={url("cream")} stroke={OUT} strokeWidth={6} strokeLinejoin="round" />
          <path d="M44,144 H356 L360,186 H40 Z" fill={url("red")} stroke={OUT} strokeWidth={5} strokeLinejoin="round" />
          <rect x={96} y={124} width={208} height={24} rx={4} fill="#1f2937" stroke={OUT} strokeWidth={4} />
          {/* 金色细线与电源开关 */}
          <line x1={44} y1={198} x2={356} y2={198} stroke={url("brass")} strokeWidth={5} />
          <rect x={62} y={208} width={42} height={20} rx={4} fill={joy ? "#22c55e" : "#94a3b8"} stroke={OUT} strokeWidth={3} />
          <rect x={282} y={206} width={48} height={22} rx={4} fill="#ef4444" stroke={OUT} strokeWidth={3} />
          {/* 两个手柄 */}
          {[96, 272].map((cx, i) => {
            const dx = joy ? Math.sin(frame * 0.45 + i * 2) * 14 : 0;
            const dy = joy ? Math.cos(frame * 0.38 + i) * 10 : 0;
            return (
              <g key={cx}>
                <path d={`M${cx},268 C${cx - 20},300 ${cx + 40},310 ${cx + dx},${308 + dy}`} fill="none" stroke={OUT} strokeWidth={5} />
                <g transform={`translate(${dx.toFixed(1)} ${dy.toFixed(1)}) rotate(${joy ? (i ? 10 : -10) : 0} ${cx} 296)`}>
                  <rect x={cx - 44} y={272} width={88} height={46} rx={8} fill={url("cream")} stroke={OUT} strokeWidth={5} />
                  <rect x={cx - 32} y={285} width={22} height={7} fill={OUT} />
                  <rect x={cx - 24.5} y={277.5} width={7} height={22} fill={OUT} />
                  <circle cx={cx + 20} cy={290} r={7} fill="#e02424" stroke={OUT} strokeWidth={2.5} />
                  <circle cx={cx + 32} cy={298} r={7} fill="#e02424" stroke={OUT} strokeWidth={2.5} />
                </g>
              </g>
            );
          })}
        </g>
      );
    }

    case "lamp": {
      const glow = joy ? 0.32 + Math.sin(frame * 0.2) * 0.05 : 0.06;
      return (
        <g>
          <Defs u={u} />
          <GroundShadow cx={200} cy={324} rx={105} />
          {/* 光锥 */}
          <polygon points="128,168 256,138 336,316 84,316" fill="#fef08a" opacity={glow} />
          {/* 底座 */}
          <ellipse cx={168} cy={312} rx={72} ry={16} fill={url("green")} stroke={OUT} strokeWidth={5} />
          <path d="M96,312 Q100,290 168,290 Q236,290 240,312 Z" fill={url("green")} stroke={OUT} strokeWidth={5} />
          {/* 弯管支架 */}
          <path d="M168,292 C168,224 160,178 214,124" fill="none" stroke={OUT} strokeWidth={20} strokeLinecap="round" />
          <path d="M168,292 C168,224 160,178 214,124" fill="none" stroke={url("chrome")} strokeWidth={11} strokeLinecap="round" />
          <circle cx={168} cy={238} r={12} fill={url("brass")} stroke={OUT} strokeWidth={3} />
          {/* 灯罩 */}
          <g transform="rotate(24 228 118)">
            <path d="M164,128 L186,68 H270 L292,128 Z" fill={url("red")} stroke={OUT} strokeWidth={6} strokeLinejoin="round" />
            <ellipse cx={228} cy={128} rx={64} ry={12} fill="#fef08a" stroke={OUT} strokeWidth={5} />
            <path d="M194,76 H262" stroke="rgba(255,255,255,0.6)" strokeWidth={6} strokeLinecap="round" />
          </g>
          {/* 拉绳珠链 */}
          <line x1={252} y1={136} x2={252 + Math.sin(frame * 0.12) * 6} y2={188} stroke={OUT} strokeWidth={3} strokeDasharray="4 4" />
          <circle cx={252 + Math.sin(frame * 0.12) * 6} cy={192} r={7} fill={url("brass")} stroke={OUT} strokeWidth={3} />
          <Sparkles on={joy} frame={frame} points={[[302, 206], [84, 196]]} />
        </g>
      );
    }

    case "iron": {
      const steamJet = joy ? (frame * 4) % 30 : 0;
      return (
        <g>
          <Defs u={u} />
          <GroundShadow cy={312} rx={152} />
          {/* 电源线 */}
          <path d="M116,230 C40,220 40,302 88,304" fill="none" stroke={OUT} strokeWidth={8} strokeLinecap="round" />
          {/* 手柄 */}
          <path d="M126,198 L146,112 H264 L286,198" fill="none" stroke={OUT} strokeWidth={34} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M126,198 L146,112 H264 L286,198" fill="none" stroke="#2d241f" strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" />
          {/* 水箱金属体 */}
          <path d="M86,254 L106,170 Q110,156 128,156 H288 L336,252 Z" fill={url("chrome")} stroke={OUT} strokeWidth={6} strokeLinejoin="round" />
          <path d="M142,168 H274 L304,236 H124 Z" fill={url("teal")} stroke={OUT} strokeWidth={4} strokeLinejoin="round" />
          <ellipse cx={222} cy={200} rx={22} ry={20} fill={url("red")} stroke={OUT} strokeWidth={4} />
          <path d="M150,176 H250" stroke="rgba(255,255,255,0.7)" strokeWidth={5} strokeLinecap="round" />
          {/* 底板 */}
          <path d="M66,254 L354,252 L366,284 Q366,300 348,300 H82 Q64,300 66,284 Z" fill={url("chrome")} stroke={OUT} strokeWidth={6} strokeLinejoin="round" />
          {joy ? (
            <g stroke="#ffffff" strokeWidth={5} strokeLinecap="round" opacity={0.85}>
              <line x1={336} y1={218 - steamJet} x2={362} y2={200 - steamJet} />
              <line x1={342} y1={236 - steamJet} x2={376} y2={224 - steamJet} />
            </g>
          ) : null}
          <Sparkles on={joy} frame={frame} points={[[94, 146], [326, 126]]} />
        </g>
      );
    }

    case "productBox":
    default: {
      const bob = joy ? Math.abs(Math.sin(frame * 0.18)) * -18 : jitter;
      return (
        <g transform={`translate(0 ${bob.toFixed(1)})`}>
          <Defs u={u} />
          <GroundShadow cy={318 - bob * 0.5} />
          {/* 立体礼盒顶面 */}
          <polygon points="96,122 226,82 322,120 192,164" fill="#ff7b54" stroke={OUT} strokeWidth={6} strokeLinejoin="round" />
          {/* 右侧面（暗面体现厚度） */}
          <polygon points="192,164 322,120 322,282 192,326" fill="#b91c1c" stroke={OUT} strokeWidth={6} strokeLinejoin="round" />
          {/* 正面 */}
          <rect x={96} y={122} width={96} height={204} fill={url("red")} stroke={OUT} strokeWidth={6} />
          <polygon points="192,164 322,120 322,282 192,326" fill="none" />
          {/* 缎带 */}
          <rect x={130} y={122} width={26} height={204} fill={url("brass")} stroke={OUT} strokeWidth={3} />
          <polygon points="130,122 226,84 250,94 156,132" fill="#fde047" stroke={OUT} strokeWidth={3} strokeLinejoin="round" />
          <polygon points="226,84 250,94 250,298 226,308" fill="#eab308" stroke={OUT} strokeWidth={3} />
          {/* 正面星芒徽章（无字纯图形） */}
          <polygon
            points="168,152 178,176 204,174 186,194 196,218 172,208 154,226 154,200 130,190 154,182"
            fill="#fff59d"
            stroke={OUT}
            strokeWidth={3.5}
            strokeLinejoin="round"
          />
          <circle cx={262} cy={204} r={26} fill={url("chrome")} stroke={OUT} strokeWidth={4} />
          {/* 蝴蝶结 */}
          <path d="M196,104 C160,66 138,88 158,106 C172,118 188,108 196,104 Z" fill={url("brass")} stroke={OUT} strokeWidth={4} />
          <path d="M196,104 C232,66 254,88 234,106 C220,118 204,108 196,104 Z" fill={url("brass")} stroke={OUT} strokeWidth={4} />
          <circle cx={196} cy={104} r={11} fill="#eab308" stroke={OUT} strokeWidth={4} />
          <Sparkles on={joy} frame={frame} points={[[82, 102], [340, 92]]} />
        </g>
      );
    }
  }
};

export const PropSvg: React.FC<{type: string; phase: "trouble" | "joy"; frame: number; width: number; height?: number}> = ({
  type,
  phase,
  frame,
  width,
  height,
}) => (
  <svg width={width} height={height ?? width * 0.9} viewBox="0 0 400 360" style={{display: "block", overflow: "visible"}}>
    <PropArt type={type} phase={phase} frame={frame} />
  </svg>
);
