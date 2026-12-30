import React from "react";
import {Img, staticFile} from "remotion";
import {fonts} from "./theme";
import {estimateTextWidth} from "./shared";

const pad2 = (n: number) => String(Math.max(0, n)).padStart(2, "0");

export interface CrtOverlayProps {
  frame: number;
  fps: number;
  width: number;
  height: number;
  intensity: number;
  stationName: string;
  channelNo: number;
  channelStartFrame: number;
  logoSrc?: string;
  showStationBadge: boolean;
  showTicker: boolean;
  tickerText: string;
}

export const CrtOverlay: React.FC<CrtOverlayProps> = ({
  frame,
  fps,
  width: W,
  height: H,
  intensity,
  stationName,
  channelNo,
  channelStartFrame,
  logoSrc,
  showStationBadge,
  showTicker,
  tickerText,
}) => {
  const scale = H / 1080;
  const sec = Math.floor(frame / fps);
  const mm = pad2(Math.floor(sec / 60));
  const ss = pad2(sec % 60);

  const sinceSwitch = frame - channelStartFrame;
  const chOsdAlpha = channelStartFrame > 0 && sinceSwitch >= 0 && sinceSwitch < fps * 0.85
    ? Math.min(1, (fps * 0.85 - sinceSwitch) / (fps * 0.25))
    : 0;

  const radius = Math.round(H * 0.055);
  const insetX = Math.round(W * 0.004);
  const insetY = Math.round(H * 0.006);

  // 噪点贴图：4 张循环 + 确定性位移，避免 feTurbulence 拖慢逐帧渲染
  const noiseIdx = Math.abs(Math.floor(frame / 2)) % 4;
  const bgPosX = (frame * 53) % 256;
  const bgPosY = (frame * 97) % 192;

  const tickerFontSize = Math.round(H * 0.033);
  const tickerStride = Math.max(W * 0.8, estimateTextWidth(tickerText, tickerFontSize) + W * 0.28);
  const tickerOffset = -((frame * (W * 0.0042)) % tickerStride);
  const tickerViewportW = W - W * 0.15;

  return (
    <div style={{position: "absolute", inset: 0, pointerEvents: "none", zIndex: 60}}>
      {/* 扫描线 */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: `repeating-linear-gradient(0deg, rgba(0,0,0,${0.15 * intensity}) 0px, rgba(0,0,0,${0.15 * intensity}) ${Math.max(1, 1.6 * scale).toFixed(2)}px, transparent ${Math.max(1, 1.6 * scale).toFixed(2)}px, transparent ${Math.max(3, 4 * scale).toFixed(2)}px)`,
        }}
      />

      {/* 雪花噪点 */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: `url(${staticFile(`assets/crt/noise-${noiseIdx}.png`)})`,
          backgroundRepeat: "repeat",
          backgroundSize: `${256 * scale * 1.5}px ${192 * scale * 1.5}px`,
          backgroundPosition: `${bgPosX}px ${bgPosY}px`,
          opacity: 0.085 * intensity,
          mixBlendMode: "overlay",
        }}
      />

      {/* 暗角与显像管玻璃曲面压暗 */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 56%, rgba(8,6,10,0.26) 82%, rgba(8,6,10,0.56) 100%)",
        }}
      />

      {/* 显像管圆角边框遮罩（四角暗边 + 圆角玻璃内沿） */}
      <svg width={W} height={H} style={{position: "absolute", inset: 0}}>
        <defs>
          <mask id="crt-screen-mask">
            <rect x={0} y={0} width={W} height={H} fill="white" />
            <rect x={insetX} y={insetY} width={W - insetX * 2} height={H - insetY * 2} rx={radius} ry={radius} fill="black" />
          </mask>
        </defs>
        <rect x={0} y={0} width={W} height={H} fill="#140f0c" mask="url(#crt-screen-mask)" />
        <rect
          x={insetX}
          y={insetY}
          width={W - insetX * 2}
          height={H - insetY * 2}
          rx={radius}
          ry={radius}
          fill="none"
          stroke="rgba(0,0,0,0.45)"
          strokeWidth={14 * scale}
        />
      </svg>

      {/* 左上电视台标 / 账号角标（官方彩色 logo 或简洁文字牌） */}
      {showStationBadge ? (
        <div
          style={{
            position: "absolute",
            left: W * 0.05,
            top: H * 0.036,
            display: "flex",
            alignItems: "center",
            gap: 10 * scale,
            background: "rgba(20,24,36,0.62)",
            borderRadius: 10 * scale,
            padding: `${4 * scale}px ${12 * scale}px`,
            border: `${2 * scale}px solid rgba(255,255,255,0.35)`,
            maxWidth: W * 0.28,
          }}
        >
          {logoSrc ? <Img src={staticFile(logoSrc)} style={{height: H * 0.042, width: "auto", objectFit: "contain"}} /> : null}
          <span
            style={{
              fontFamily: fonts.sans,
              fontWeight: 700,
              fontSize: H * 0.024,
              color: "#fff8d6",
              textShadow: "1px 2px 0 rgba(0,0,0,0.8)",
              whiteSpace: "nowrap",
            }}
          >
            {stationName}
          </span>
        </div>
      ) : null}

      {/* 换台后短暂闪现的大频道号 OSD */}
      {chOsdAlpha > 0 ? (
        <div
          style={{
            position: "absolute",
            left: W * 0.055,
            top: H * (showStationBadge ? 0.10 : 0.045),
            fontFamily: fonts.vcr,
            fontSize: H * 0.082,
            color: "#d8ffe0",
            opacity: chOsdAlpha,
            textShadow: "0 0 10px rgba(120,255,150,0.45), 3px 3px 0 rgba(0,0,0,0.85)",
            letterSpacing: 2 * scale,
          }}
        >
          CH {pad2(channelNo)}
        </div>
      ) : null}

      {/* 右上 VCR 录像机时间码 + PLAY 标 */}
      <div
        style={{
          position: "absolute",
          right: W * 0.05,
          top: H * 0.03,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          gap: 0,
        }}
      >
        <div style={{display: "flex", alignItems: "center", gap: 10 * scale}}>
          <svg width={22 * scale} height={24 * scale} viewBox="0 0 22 24">
            <polygon points="2,2 20,12 2,22" fill="#ffffff" stroke="rgba(0,0,0,0.7)" strokeWidth={2} />
          </svg>
          <span
            style={{
              fontFamily: fonts.vcr,
              fontSize: H * 0.052,
              color: "#ffffff",
              lineHeight: 1,
              textShadow: "0 0 8px rgba(255,255,255,0.45), 2px 2px 0 rgba(0,0,0,0.85)",
              letterSpacing: 1.5 * scale,
            }}
          >
            PLAY
          </span>
        </div>
        <div
          style={{
            fontFamily: fonts.vcr,
            fontSize: H * 0.048,
            color: "#f8fafc",
            lineHeight: 1.05,
            textShadow: "0 0 8px rgba(255,255,255,0.4), 2px 2px 0 rgba(0,0,0,0.85)",
            letterSpacing: 2 * scale,
          }}
        >
          SP {mm}:{ss}
        </div>
      </div>

      {/* 底部滚动热线条（可选，纯图形左标，不压右上时间码） */}
      {showTicker && tickerText ? (
        <div
          style={{
            position: "absolute",
            left: W * 0.05,
            bottom: H * 0.02,
            width: W * 0.90,
            height: H * 0.048,
            background: "rgba(14,20,36,0.88)",
            border: `${2.5 * scale}px solid #ffcf00`,
            borderRadius: H * 0.024,
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            zIndex: 65,
          }}
        >
          <div
            style={{
              width: H * 0.048,
              height: "100%",
              background: "#e52521",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              zIndex: 2,
            }}
          >
            <svg width={22 * scale} height={24 * scale} viewBox="0 0 22 24">
              <polygon points="13,1 3,13 10,13 8,23 19,10 12,10" fill="#ffea00" stroke="#3b0808" strokeWidth={1.5} />
            </svg>
          </div>
          <div style={{position: "relative", flex: 1, height: "100%", overflow: "hidden"}}>
            {[0, 1, 2].map((k) => (
              <span
                key={k}
                style={{
                  position: "absolute",
                  left: tickerOffset + k * tickerStride,
                  top: H * 0.006,
                  fontFamily: fonts.sans,
                  fontWeight: 700,
                  fontSize: tickerFontSize,
                  color: "#ffe66d",
                  whiteSpace: "nowrap",
                  letterSpacing: 1 * scale,
                }}
              >
                {tickerText}
              </span>
            ))}
          </div>
        </div>
      ) : null}
      <span style={{display: "none"}}>{tickerViewportW}</span>
    </div>
  );
};
