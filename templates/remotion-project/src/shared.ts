import {Easing, interpolate, spring} from "remotion";

export const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const frameOf = (sec: number, fps: number): number => Math.round(sec * fps);

/** 纯确定性伪随机数（mulberry32），禁止 Math.random() */
export const seeded = (seed: number): (() => number) => {
  let a = Math.floor(seed) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const popSpring = (frame: number, startFrame: number, fps: number, damping = 11, stiffness = 280): number => {
  const local = frame - startFrame;
  if (local < 0) return 0;
  return spring({
    frame: local,
    fps,
    config: {damping, stiffness, mass: 0.65},
    durationInFrames: Math.round(0.65 * fps),
  });
};

export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

export const segProgress = (frame: number, start: number, dur: number): number =>
  interpolate(frame, [start, start + Math.max(1, dur)], [0, 1], {
    easing: Easing.bezier(0.2, 0.9, 0.2, 1),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

/** 估算字宽（中文宽体字形近似 fontSize*1.0，数字字母窄一些） */
export const estimateTextWidth = (text: string, fontSize: number): number => {
  let units = 0;
  for (const ch of text) {
    if (/[0-9A-Za-z]/.test(ch)) units += 0.62;
    else if (ch.trim() === "") units += 0.3;
    else units += 1.0;
  }
  return units * fontSize;
};

export const fitFontSize = (text: string, baseSize: number, maxWidth: number, maxScaleUp = 1): number => {
  const w = estimateTextWidth(text, baseSize);
  if (w <= maxWidth) return baseSize * maxScaleUp;
  return Math.max(24, (baseSize * maxWidth) / w);
};
