import React from "react";
import {Img, staticFile} from "remotion";
import {popSpring} from "./shared";

export interface MascotProps {
  mascotDir: string;
  pose: string;
  availablePoses?: string[];
  heightPx: number;
  centerX: number;
  feetY: number;
  frame: number;
  fps: number;
  poseStartFrame: number;
  happy?: boolean;
  zIndex?: number;
}

export const Mascot: React.FC<MascotProps> = ({
  mascotDir,
  pose,
  availablePoses,
  heightPx,
  centerX,
  feetY,
  frame,
  fps,
  poseStartFrame,
  happy = false,
  zIndex = 12,
}) => {
  // 绝不伪造公仔，也不镜像；只渲染已确认存在的姿势文件，杜绝 404 导致 Remotion 中断
  if (availablePoses && !availablePoses.includes(pose)) return null;

  const p = popSpring(frame, poseStartFrame, fps, 12, 300);
  const appearScale = 0.82 + 0.18 * p;
  const hop = happy && frame >= poseStartFrame ? -Math.abs(Math.sin((frame - poseStartFrame) * 0.16)) * heightPx * 0.035 : 0;
  const breathe = 1 + Math.sin(frame * 0.13) * 0.012;

  const boxW = heightPx * 1.5;
  return (
    <>
      {/* 脚底接触投影 */}
      <div
        style={{
          position: "absolute",
          left: centerX - heightPx * 0.33,
          top: feetY - heightPx * 0.028,
          width: heightPx * 0.66,
          height: heightPx * 0.06,
          borderRadius: "50%",
          background: "radial-gradient(ellipse at center, rgba(20,10,5,0.45) 0%, rgba(20,10,5,0) 72%)",
          zIndex: zIndex - 1,
          transform: `scale(${1 + hop / (heightPx * 0.4)})`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: centerX - boxW / 2,
          top: feetY - heightPx * 1.08,
          width: boxW,
          height: heightPx * 1.08,
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          zIndex,
          pointerEvents: "none",
        }}
      >
        <Img
          src={staticFile(`${mascotDir.replace(/\/$/, "")}/${pose}.png`)}
          style={{
            height: heightPx,
            width: "auto",
            maxWidth: "100%",
            objectFit: "contain",
            transform: `translateY(${hop.toFixed(1)}px) scale(${appearScale.toFixed(3)}, ${(appearScale * breathe).toFixed(3)})`,
            transformOrigin: "50% 100%",
            // 关键：绝不写 scaleX(-1) 镜像公仔，保持光源与服装方向一致
          }}
        />
      </div>
    </>
  );
};
