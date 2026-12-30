import React from "react";
import {interpolate} from "remotion";
import {seeded} from "./shared";

export interface SwitchOverlayProps {
  mode: string;
  localFrame: number;
  totalFrames: number;
  width: number;
  height: number;
  outgoing: React.ReactNode;
  incoming: React.ReactNode;
}

/** 0.3s 换台层：滚走带雪花 / 压成一条线再弹开 / 横推 / 搜台闪切 */
export const SwitchOverlay: React.FC<SwitchOverlayProps> = ({
  mode,
  localFrame,
  totalFrames,
  width: W,
  height: H,
  outgoing,
  incoming,
}) => {
  const p = Math.min(1, Math.max(0, (localFrame + 1) / totalFrames));
  const clampOpt = {extrapolateLeft: "clamp", extrapolateRight: "clamp"} as const;
  const snowPeak = Math.sin(p * Math.PI);
  const noiseShift = (localFrame * 41) % 120;

  const snowOverlay = (opacity: number) => (
    <div
      style={{
        position: "absolute",
        inset: 0,
        backgroundImage: "repeating-linear-gradient(0deg, rgba(255,255,255,0.65) 0px, rgba(30,30,40,0.65) 2px, rgba(120,120,130,0.55) 4px, rgba(10,10,15,0.7) 7px)",
        backgroundSize: "100% 28px",
        backgroundPosition: `0 ${noiseShift}px`,
        opacity,
        mixBlendMode: "normal",
      }}
    />
  );

  if (mode === "line-collapse") {
    const outScaleY = interpolate(p, [0, 0.44], [1, 0.015], clampOpt);
    const inScaleY = interpolate(p, [0.56, 1], [0.015, 1], clampOpt);
    const lineGlow = interpolate(p, [0.40, 0.52, 0.62], [0, 1, 0], clampOpt);
    return (
      <div style={{position: "absolute", inset: 0, zIndex: 50, backgroundColor: "#040406", overflow: "hidden"}}>
        {p <= 0.5 ? (
          <div style={{position: "absolute", inset: 0, transform: `scaleY(${outScaleY.toFixed(4)})`, filter: `brightness(${(1 + outScaleY * -0.0 + (1 - outScaleY) * 2.2).toFixed(2)})`}}>
            {outgoing}
          </div>
        ) : null}
        {p >= 0.5 ? (
          <div style={{position: "absolute", inset: 0, transform: `scaleY(${inScaleY.toFixed(4)})`}}>
            {incoming}
          </div>
        ) : null}
        {lineGlow > 0.01 ? (
          <div
            style={{
              position: "absolute",
              left: W * (1 - Math.max(0.06, lineGlow)) / 2,
              top: H * 0.5 - 3,
              width: W * Math.max(0.06, lineGlow),
              height: 6,
              backgroundColor: "#ffffff",
              boxShadow: "0 0 24px 10px rgba(160,230,255,0.85)",
              opacity: lineGlow,
            }}
          />
        ) : null}
        {snowOverlay(snowPeak * 0.25)}
      </div>
    );
  }

  if (mode === "slide-push") {
    const xOut = interpolate(p, [0, 1], [0, -W], {extrapolateLeft: "clamp", extrapolateRight: "clamp"});
    const xIn = interpolate(p, [0, 1], [W, 0], {extrapolateLeft: "clamp", extrapolateRight: "clamp"});
    const seamX = W * (1 - p);
    return (
      <div style={{position: "absolute", inset: 0, zIndex: 50, overflow: "hidden", backgroundColor: "#0c0c12"}}>
        <div style={{position: "absolute", inset: 0, transform: `translateX(${xOut.toFixed(1)}px)`}}>{outgoing}</div>
        <div style={{position: "absolute", inset: 0, transform: `translateX(${xIn.toFixed(1)}px)`}}>{incoming}</div>
        {/* 接缝静电撕裂亮条 */}
        <div
          style={{
            position: "absolute",
            left: seamX - 12,
            top: 0,
            width: 24,
            height: H,
            background: "linear-gradient(90deg, rgba(0,255,255,0), rgba(255,255,255,0.95), rgba(255,0,80,0))",
            boxShadow: "0 0 24px rgba(255,255,255,0.8)",
          }}
        />
        {snowOverlay(snowPeak * 0.22)}
      </div>
    );
  }

  if (mode === "tuning-flash") {
    const inP = interpolate(p, [0.25, 0.75], [0, 1], clampOpt);
    const showIn = localFrame >= Math.floor(totalFrames / 2);
    const jitterX = (seeded(localFrame * 37 + 11)() - 0.5) * 46 * snowPeak;
    const skew = (seeded(localFrame * 19 + 3)() - 0.5) * 12 * snowPeak;
    const rainbowBand = snowPeak * 0.8;
    return (
      <div style={{position: "absolute", inset: 0, zIndex: 50, backgroundColor: "#0a0a0e", overflow: "hidden"}}>
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: showIn ? 1 : 0.35,
            transform: `translateX(${jitterX.toFixed(1)}px) skewX(${skew.toFixed(1)}deg) scale(${(1 + snowPeak * 0.04).toFixed(3)})`,
          }}
        >
          {showIn ? incoming : outgoing}
        </div>
        {/* 搜台彩虹频谱横条 */}
        {rainbowBand > 0.05 ? (
          <div
            style={{
              position: "absolute",
              left: 0,
              top: H * 0.42,
              width: W,
              height: H * 0.12,
              background: "linear-gradient(90deg, #ff004c, #ffcc00, #00e676, #00e5ff, #7c4dff, #ff004c)",
              opacity: rainbowBand * 0.65,
              transform: `translateX(${(-localFrame * 90).toFixed(0)}px) scaleX(2)`,
            }}
          />
        ) : null}
        {snowOverlay(snowPeak * 0.78)}
        <span style={{display: "none"}}>{inP}</span>
      </div>
    );
  }

  // static-roll（默认）：纵向滚台 + 雪花
  const rollY = interpolate(p, [0, 1], [H * 0.92, 0], {extrapolateLeft: "clamp", extrapolateRight: "clamp"});
  const oldY = interpolate(p, [0, 1], [0, -H * 0.85], {extrapolateLeft: "clamp", extrapolateRight: "clamp"});
  const syncBarY = ((localFrame * H) / Math.max(1, totalFrames) * 2.4) % H;
  return (
    <div style={{position: "absolute", inset: 0, zIndex: 50, backgroundColor: "#090a10", overflow: "hidden"}}>
      <div style={{position: "absolute", inset: 0, transform: `translateY(${oldY.toFixed(1)}px)`}}>{outgoing}</div>
      <div style={{position: "absolute", inset: 0, transform: `translateY(${rollY.toFixed(1)}px)`}}>{incoming}</div>
      {/* 场同步滚动白条 */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: syncBarY,
          width: W,
          height: H * 0.08,
          background: "linear-gradient(0deg, rgba(255,255,255,0), rgba(255,255,255,0.72), rgba(255,255,255,0))",
          opacity: snowPeak,
        }}
      />
      {snowOverlay(snowPeak * 0.62)}
    </div>
  );
};
