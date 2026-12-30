import React from "react";
import {Img, staticFile} from "remotion";
import {PropSvg} from "./propsLibrary";
import {interpolate} from "remotion";

export const PropsStage: React.FC<{
  channelProp: string;
  propImageSrc?: string;
  customSvg?: string;
  phase: "trouble" | "joy";
  frame: number;
  startFrame: number;
  width: number;
  height: number;
}> = ({channelProp, propImageSrc, customSvg, phase, frame, startFrame, width: W, height: H}) => {
  const joy = phase === "joy";
  const isVertical = H > W;

  // 主道具放在左前方舞台，公仔站正中，二者互不遮挡；大字在最上层
  const propW = isVertical ? W * 0.30 : W * 0.245;
  const centerX = isVertical ? W * 0.18 : W * 0.20;
  const feetY = H * 0.878;

  const wiggle = joy ? Math.sin(frame * 0.28) * 5 : Math.sin(frame * 0.35) * 3;
  const hop = joy ? -Math.abs(Math.sin(frame * 0.24)) * H * 0.016 : 0;
  const enterScale = interpolate(frame - startFrame, [0, 8], [0.6, 1], {extrapolateLeft: "clamp", extrapolateRight: "clamp"});

  return (
    <div
      style={{
        position: "absolute",
        left: centerX - propW / 2,
        top: feetY - propW * 0.9 + hop,
        width: propW,
        height: propW * 0.9,
        transform: `rotate(${wiggle.toFixed(2)}deg) scale(${enterScale.toFixed(3)})`,
        transformOrigin: "50% 90%",
        filter: joy ? "drop-shadow(0 14px 16px rgba(0,0,0,0.26))" : "saturate(0.72) brightness(0.92) drop-shadow(0 12px 14px rgba(0,0,0,0.22))",
        zIndex: 10,
      }}
    >
      {propImageSrc ? (
        <div
          style={{
            width: "100%",
            height: "100%",
            background: "#fffdf5",
            border: `${Math.max(6, W * 0.006)}px solid #e02424`,
            outline: `${Math.max(3, W * 0.002)}px solid #ffd700`,
            borderRadius: W * 0.018,
            boxShadow: `0 ${W * 0.012}px 0 #8f1212`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: W * 0.01,
            boxSizing: "border-box",
          }}
        >
          <Img src={staticFile(propImageSrc)} style={{width: "100%", height: "100%", objectFit: "contain"}} />
        </div>
      ) : customSvg ? (
        <div style={{width: "100%", height: "100%"}} dangerouslySetInnerHTML={{__html: customSvg}} />
      ) : (
        <PropSvg type={channelProp} phase={phase} frame={frame} width={propW} height={propW * 0.9} />
      )}
    </div>
  );
};
