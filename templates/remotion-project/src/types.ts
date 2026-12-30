export type EntryKind = "slam" | "drop" | "flap" | "type" | "swing" | "jump" | "slide";

export interface WordToken {
  text: string;
  startSec: number;
  endSec: number;
  entry: EntryKind;
}

export interface LineVisual {
  index: number;
  id: string;
  text: string;
  role: string;
  startSec: number;
  endSec: number;
  charStarts: number[];
  tokens: WordToken[];
  isSlogan: boolean;
}

export interface ChannelSpec {
  id: string;
  channelNo: number;
  startSec: number;
  endSec: number;
  mood: "bright" | "qa" | "outro" | string;
  bg: string;
  prop: string;
  propImageSrc?: string;
  customSvg?: string;
  propNote?: string;
  propMaterial?: string;
  mascotTroublePose: string;
  mascotJoyPose: string;
  mascotStaticPose: string;
  mascotHeightRatio: number;
  sloganCarrier: string;
  sloganLineIndices: number[];
  sloganStartSec: number | null;
  transitionIn: string;
  transitionDuration: number;
  lines: LineVisual[];
  uiLabels: string[];
  stickerImageSrc?: string;
  stickerCorner?: string;
  sloganBadge?: boolean;
}

export type RetroTvProps = {
  title: string;
  accountName: string;
  slogan: string;
  fps: number;
  width: number;
  height: number;
  durationSeconds: number;
  theme: string;
  fontFamily: "huangyou" | "kuaile" | string;
  sloganCarrier: string;
  mascotDir: string;
  availableMascots?: string[];
  logoSrc: string;
  tickerText: string;
  showTicker: boolean;
  showCountdown: boolean;
  showStationBadge: boolean;
  stationName: string;
  masterAudio: string;
  crtIntensity: number;
  transitionDuration: number;
  tvOffDuration: number;
  tailSeconds?: number;
  endCardText?: string;
  channels: ChannelSpec[];
};
