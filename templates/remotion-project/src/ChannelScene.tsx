import React from "react";
import {Img, interpolate, staticFile} from "remotion";
import type {ChannelSpec, RetroTvProps} from "./types";
import {fonts, resolvePalette} from "./theme";
import {clamp, frameOf, seeded} from "./shared";
import {Backgrounds, StagePlatform} from "./Backgrounds";
import {BigWords} from "./BigWords";
import {SloganBadge} from "./SloganBadge";
import {Mascot} from "./Mascot";
import {PropsStage} from "./PropsStage";

const CONFETTI_COLORS = ["#ff3b30", "#ffd400", "#00d4ff", "#ff4fa0", "#4ade80", "#a855f7", "#ffffff"];

const Confetti: React.FC<{frame: number; startFrame: number; width: number; height: number}> = ({frame, startFrame, width: W, height: H}) => {
  const t = Math.max(0, frame - startFrame);
  const items = Array.from({length: 46}).map((_, i) => {
    const r1 = seeded(i * 17 + 3)();
    const r2 = seeded(i * 31 + 9)();
    const r3 = seeded(i * 53 + 1)();
    const x = (r1 * W + Math.sin(t * 0.05 + i) * 32) % W;
    const fall = (r2 * H + t * (3.2 + r3 * 4.5)) % (H * 1.15);
    const size = 11 + r3 * 14;
    const rot = t * (4 + r3 * 6) + i * 30;
    const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    return {x, y: fall - H * 0.08, size, rot, color, tri: i % 3 === 0};
  });
  return (
    <svg width={W} height={H} style={{position: "absolute", inset: 0, zIndex: 16, pointerEvents: "none"}}>
      {items.map((c, i) =>
        c.tri ? (
          <polygon key={i} points={`0,${-c.size / 2} ${c.size / 2},${c.size / 2} ${-c.size / 2},${c.size / 2}`} fill={c.color} transform={`translate(${c.x} ${c.y}) rotate(${c.rot})`} />
        ) : (
          <rect key={i} x={-c.size / 2} y={-c.size / 4} width={c.size} height={c.size / 2} fill={c.color} transform={`translate(${c.x} ${c.y}) rotate(${c.rot})`} />
        ),
      )}
    </svg>
  );
};

export const ChannelScene: React.FC<{
  channel: ChannelSpec;
  allProps: RetroTvProps;
  frame: number;
  width: number;
  height: number;
}> = ({channel, allProps, frame, width: W, height: H}) => {
  const fps = allProps.fps;
  const startF = frameOf(channel.startSec, fps);
  const sloganStartF = channel.sloganStartSec !== null ? frameOf(channel.sloganStartSec, fps) : null;
  const isQA = channel.mood === "qa" && sloganStartF !== null;
  const isJoyPhase = isQA ? frame >= sloganStartF : channel.mood !== "problem";

  // 明亮度进度：口号开口那一帧立刻起跳，4 帧内拉满
  let moodP = 1;
  if (isQA && sloganStartF !== null) {
    moodP = interpolate(frame, [sloganStartF, sloganStartF + 4], [0.12, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  } else if (channel.mood === "outro") {
    moodP = 1;
  }
  const isBright = moodP > 0.5;
  const pal = resolvePalette(channel.bg || allProps.theme, allProps.theme);

  // 当前应当显示的台词行（按真实开口帧切换）
  let activeLine = null as (typeof channel.lines)[number] | null;
  for (const ln of channel.lines) {
    if (frame >= frameOf(ln.startSec, fps)) activeLine = ln;
  }

  // 公仔姿势与起跳帧
  const pose = isQA ? (isJoyPhase ? channel.mascotJoyPose : channel.mascotTroublePose) : channel.mascotStaticPose;
  const poseStartFrame = isQA && isJoyPhase && sloganStartF !== null ? sloganStartF : startF;
  const mascotH = H * (channel.mood === "outro" ? Math.max(0.48, channel.mascotHeightRatio) : channel.mascotHeightRatio);
  const mascotFeetY = H * (channel.mood === "outro" ? 0.905 : 0.875);

  const showSloganOnBadge = activeLine && activeLine.isSlogan && channel.sloganBadge !== false;
  const flashOpacity = sloganStartF !== null ? Math.max(0, 0.32 - Math.max(0, frame - sloganStartF) * 0.07) : 0;

  // 倒计时角标（右上角时间码下方，纯几何色块+秒数倒计时属 UI 小件，关闭则只留 VCR 时间码）
  const remainToEnd = Math.max(0, Math.ceil(channel.endSec - frame / fps));

  // 第 7 步可选老物件实物贴图（白边剪贴风，掉下弹两下，在字和公仔后面）
  const stickerCorner = channel.stickerCorner || "tl";
  const stickerPos: React.CSSProperties =
    stickerCorner === "bl"
      ? {left: W * 0.045, top: H * 0.58}
      : stickerCorner === "br"
        ? {right: W * 0.045, top: H * 0.58}
        : stickerCorner === "tr"
          ? {right: W * 0.055, top: H * 0.17}
          : {left: W * 0.045, top: H * 0.14};

  return (
    <div style={{position: "absolute", inset: 0, overflow: "hidden"}}>
      <Backgrounds bg={channel.bg} theme={allProps.theme} moodProgress={moodP} frame={frame} width={W} height={H} />
      <StagePlatform width={W} height={H} accentColor={isBright ? pal.accent : "#9ca3af"} bright={moodP} />

      <PropsStage
        channelProp={channel.prop}
        propImageSrc={channel.propImageSrc}
        customSvg={channel.customSvg}
        phase={isBright ? "joy" : "trouble"}
        frame={frame}
        startFrame={startF}
        width={W}
        height={H}
      />

      <Mascot
        mascotDir={allProps.mascotDir}
        pose={pose}
        availablePoses={allProps.availableMascots}
        heightPx={mascotH}
        centerX={W / 2}
        feetY={mascotFeetY}
        frame={frame}
        fps={fps}
        poseStartFrame={poseStartFrame}
        happy={isBright}
        zIndex={13}
      />

      {isBright && channel.mood !== "outro" ? <Confetti frame={frame} startFrame={sloganStartF ?? startF} width={W} height={H} /> : null}
      {channel.mood === "outro" ? <Confetti frame={frame} startFrame={startF} width={W} height={H} /> : null}

      {channel.stickerImageSrc ? (
        <div
          style={{
            position: "absolute",
            width: W * 0.14,
            height: W * 0.14,
            ...stickerPos,
            background: "#ffffff",
            padding: W * 0.006,
            boxSizing: "border-box",
            borderRadius: 10,
            boxShadow: "0 10px 20px rgba(0,0,0,0.3)",
            zIndex: 8,
            transform: `translateY(${interpolate(frame, [startF, startF + 6, startF + 11, startF + 16], [-H * 0.5, 14, -6, 0], {extrapolateLeft: "clamp", extrapolateRight: "clamp"})}px) rotate(-8deg)`,
          }}
        >
          <Img src={staticFile(channel.stickerImageSrc)} style={{width: "100%", height: "100%", objectFit: "contain"}} />
        </div>
      ) : null}

      {/* 主视觉字层：口号牌或立体大字（zIndex 20+ 永远压在装饰和公仔之上） */}
      {showSloganOnBadge && activeLine ? (
        <SloganBadge
          text={activeLine.text}
          carrier={channel.sloganCarrier || allProps.sloganCarrier}
          frame={frame}
          startSec={activeLine.startSec}
          fps={fps}
          width={W}
          height={H}
          fontFamily={allProps.fontFamily}
        />
      ) : activeLine ? (
        <BigWords
          line={activeLine}
          frame={frame}
          fps={fps}
          width={W}
          height={H}
          fontFamily={allProps.fontFamily}
          bandTopRatio={channel.mood === "outro" ? 0.085 : 0.115}
          bandHeightRatio={channel.mood === "outro" ? 0.28 : 0.41}
        />
      ) : null}

      {/* 经批准的角标（uiLabels，放右上时间码下方，避开大字与公仔脸） */}
      {channel.uiLabels.slice(0, 2).map((label, idx) => (
        <div
          key={`${channel.id}-label-${idx}`}
          style={{
            position: "absolute",
            right: W * 0.028,
            top: H * 0.15 + idx * H * 0.065,
            background: idx % 2 === 0 ? "#ffcf00" : "#e52521",
            color: idx % 2 === 0 ? "#b91c1c" : "#fff",
            fontFamily: fonts.huangyou,
            fontSize: H * 0.036,
            padding: `${H * 0.006}px ${W * 0.018}px`,
            borderRadius: 999,
            border: `3px solid #2a0a04`,
            boxShadow: "0 4px 0 rgba(0,0,0,0.35)",
            zIndex: 26,
            whiteSpace: "nowrap",
          }}
        >
          {label}
        </div>
      ))}

      {allProps.showCountdown && channel.mood === "outro" ? (
        <div
          style={{
            position: "absolute",
            right: W * 0.028,
            top: H * 0.15,
            background: "#e52521",
            color: "#fff8d6",
            fontFamily: fonts.sans,
            fontSize: H * 0.028,
            padding: `${H * 0.004}px ${W * 0.012}px`,
            borderRadius: 8,
            border: "3px solid #fff",
            zIndex: 26,
            whiteSpace: "nowrap",
          }}
        >
          {`限时 ${String(remainToEnd).padStart(2, "0")}`}
        </div>
      ) : null}

      {/* 口号翻转瞬间的亮闪 */}
      {flashOpacity > 0 ? (
        <div style={{position: "absolute", inset: 0, backgroundColor: `rgba(255,250,205,${clamp(flashOpacity, 0, 1)})`, zIndex: 30, pointerEvents: "none"}} />
      ) : null}
    </div>
  );
};
