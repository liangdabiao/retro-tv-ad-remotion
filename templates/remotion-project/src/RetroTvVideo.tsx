import React from "react";
import {AbsoluteFill, Audio, interpolate, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import type {RetroTvProps} from "./types";
import {ensureFontsLoaded, fonts} from "./theme";
import {clamp, frameOf} from "./shared";
import {ChannelScene} from "./ChannelScene";
import {SwitchOverlay} from "./ChannelTransition";
import {CrtOverlay} from "./CrtOverlay";

export type {RetroTvProps} from "./types";

export const RetroTvVideo: React.FC<RetroTvProps> = (rawProps) => {
  ensureFontsLoaded();
  const frame = useCurrentFrame();
  const {fps, width: W, height: H, durationInFrames} = useVideoConfig();
  const props: RetroTvProps = {...rawProps, fps};

  const channels = props.channels || [];
  if (channels.length === 0) {
    return <AbsoluteFill style={{backgroundColor: "#000"}} />;
  }

  // 当前频道：最后一个 startFrame <= frame 的频道
  let activeIdx = 0;
  for (let i = 0; i < channels.length; i++) {
    if (frame >= frameOf(channels[i].startSec, fps)) activeIdx = i;
  }
  const cur = channels[activeIdx];
  const next = activeIdx + 1 < channels.length ? channels[activeIdx + 1] : null;

  let transitionNode: React.ReactNode = null;
  if (next) {
    const nextStartF = frameOf(next.startSec, fps);
    const td = next.transitionDuration || props.transitionDuration || 0.3;
    const transFrames = Math.max(1, Math.round(td * fps));
    const startTransF = nextStartF - transFrames;
    if (frame >= startTransF && frame < nextStartF) {
      transitionNode = (
        <SwitchOverlay
          mode={next.transitionIn || "static-roll"}
          localFrame={frame - startTransF}
          totalFrames={transFrames}
          width={W}
          height={H}
          outgoing={<ChannelScene channel={cur} allProps={props} frame={frame} width={W} height={H} />}
          incoming={<ChannelScene channel={next} allProps={props} frame={frame} width={W} height={H} />}
        />
      );
    }
  }

  // 关电视收尾（最后 tvOffDuration 秒：纵向压扁 -> 横向收成亮线 -> 黑点熄灭 -> 干净黑场）
  const tvOffSec = props.tvOffDuration ?? 0.55;
  const tvOffFrames = Math.max(1, Math.round(tvOffSec * fps));
  const offLocal = frame - (durationInFrames - tvOffFrames);
  const clampOpt = {extrapolateLeft: "clamp", extrapolateRight: "clamp"} as const;

  let contentTransform = "none";
  let showDot = false;
  let dotScale = 1;
  if (offLocal >= 0) {
    const pSquash = tvOffFrames * 0.45;
    const pLine = tvOffFrames * 0.74;
    if (offLocal < pSquash) {
      const sy = interpolate(offLocal, [0, pSquash], [1, 0.028], clampOpt);
      const sx = interpolate(offLocal, [0, pSquash], [1, 1.04], clampOpt);
      contentTransform = `scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
    } else if (offLocal < pLine) {
      const sx = interpolate(offLocal, [pSquash, pLine], [1.04, 0.0], clampOpt);
      contentTransform = `scale(${Math.max(0, sx).toFixed(4)}, 0.025)`;
    } else {
      contentTransform = "scale(0, 0)";
      const dp = (offLocal - pLine) / Math.max(1, tvOffFrames - pLine);
      showDot = dp < 0.8;
      dotScale = Math.max(0, 1 - dp / 0.8);
    }
  }

  return (
    <AbsoluteFill style={{backgroundColor: "#050505", overflow: "hidden"}}>
      {props.masterAudio ? <Audio src={staticFile(props.masterAudio)} volume={1} /> : null}

      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: contentTransform,
          transformOrigin: "50% 50%",
          filter: props.crtIntensity > 0 ? `blur(${(0.55 * props.crtIntensity).toFixed(2)}px) saturate(${(1.06 + props.crtIntensity * 0.05).toFixed(2)}) contrast(1.03)` : "none",
        }}
      >
        <ChannelScene channel={cur} allProps={props} frame={frame} width={W} height={H} />
        {transitionNode}
        {offLocal < 0 ? (
          <CrtOverlay
            frame={frame}
            fps={fps}
            width={W}
            height={H}
            intensity={props.crtIntensity}
            stationName={props.stationName}
            channelNo={cur.channelNo}
            channelStartFrame={frameOf(cur.startSec, fps)}
            logoSrc={props.logoSrc}
            showStationBadge={props.showStationBadge}
            showTicker={props.showTicker}
            tickerText={props.tickerText}
          />
        ) : null}
      </div>

      {/* 纯配乐尾巴的片尾卡：显示最终页网址，不占大字词槽 */}
      {offLocal < 0 && props.endCardText ? (
        (() => {
          const tailSec = props.tailSeconds ?? 4.0;
          const endStartF = durationInFrames - tvOffFrames - Math.max(1, Math.round(tailSec * fps));
          if (frame < endStartF) return null;
          const p = Math.min(1, (frame - endStartF) / Math.max(1, Math.round(0.28 * fps)));
          return (
            <>
            <div style={{position: "absolute", inset: 0, background: "rgba(18,6,6,0.62)", opacity: p, zIndex: 69}} />
            <div
              style={{
                position: "absolute",
                left: W * 0.08,
                top: H * 0.34,
                width: W * 0.84,
                height: H * 0.28,
                opacity: p,
                transform: `scale(${(0.94 + 0.06 * p).toFixed(4)})`,
                background: "linear-gradient(180deg, #b81414 0%, #8d0d0d 100%)",
                border: `${Math.round(H * 0.012)}px solid #ffcf00`,
                borderRadius: H * 0.03,
                boxShadow: `0 0 0 ${Math.round(H * 0.006)}px #2a0808, 0 ${Math.round(H * 0.02)}px ${Math.round(H * 0.05)}px rgba(0,0,0,0.65)`,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: H * 0.025,
                zIndex: 70,
              }}
            >
              <div
                style={{
                  fontFamily: fonts.huangyou,
                  fontSize: H * 0.072,
                  color: "#ffe23b",
                  textShadow: `0 ${Math.round(H * 0.008)}px 0 #4a0808`,
                  whiteSpace: "nowrap",
                }}
              >
                欢迎光临 {props.stationName}
              </div>
              <div
                style={{
                  fontFamily: fonts.sans,
                  fontWeight: 700,
                  fontSize: H * 0.044,
                  color: "#fff8d6",
                  background: "rgba(30,8,8,0.55)",
                  border: `${Math.round(H * 0.004)}px solid rgba(255,207,0,0.8)`,
                  borderRadius: H * 0.012,
                  padding: `${H * 0.01}px ${W * 0.03}px`,
                  whiteSpace: "nowrap",
                }}
              >
                {props.endCardText}
              </div>
            </div>
            </>
          );
        })()
      ) : null}

      {showDot ? (
        <div
          style={{
            position: "absolute",
            left: W / 2 - 10 * dotScale,
            top: H / 2 - 10 * dotScale,
            width: 20 * dotScale,
            height: 20 * dotScale,
            borderRadius: "50%",
            backgroundColor: "#e0f7ff",
            boxShadow: "0 0 24px 8px rgba(150,230,255,0.65)",
          }}
        />
      ) : null}
      <span style={{display: "none"}}>{clamp(offLocal, -1, 0)}</span>
    </AbsoluteFill>
  );
};
