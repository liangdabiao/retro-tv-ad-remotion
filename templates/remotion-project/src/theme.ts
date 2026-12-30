import {continueRender, delayRender, staticFile} from "remotion";

const fontFiles = [
  {family: "TV HuangYou", file: "assets/fonts/ZCOOLQingKeHuangYou-Regular.ttf", weight: "400"},
  {family: "TV KuaiLe", file: "assets/fonts/ZCOOLKuaiLe-Regular.ttf", weight: "400"},
  {family: "VCR OSD", file: "assets/fonts/VT323-Regular.ttf", weight: "400"},
  {family: "Noto Sans SC", file: "assets/fonts/NotoSansSC-700.ttf", weight: "700"},
] as const;

let fontHandle: Promise<void> | null = null;

export const ensureFontsLoaded = (): void => {
  if (fontHandle || typeof document === "undefined") return;
  const handle = delayRender("Loading retro TV bundled fonts");
  fontHandle = Promise.all(
    fontFiles.map(async (font) => {
      const face = new FontFace(font.family, `url(${staticFile(font.file)})`, {
        weight: font.weight,
        style: "normal",
        display: "block",
      });
      const loaded = await face.load();
      document.fonts.add(loaded);
    }),
  )
    .then(() => document.fonts.ready.then(() => undefined))
    .then(() => continueRender(handle))
    .catch((err) => {
      console.error("Retro TV font loading failed", err);
      continueRender(handle);
    });
};

export const fonts = {
  huangyou: '"TV HuangYou", "TV KuaiLe", "Noto Sans SC", sans-serif',
  kuaile: '"TV KuaiLe", "TV HuangYou", "Noto Sans SC", sans-serif',
  vcr: '"VCR OSD", monospace',
  sans: '"Noto Sans SC", sans-serif',
};

export interface RetroPalette {
  bgDull: string;
  bgBright: string;
  rayDull: string;
  rayBright: string;
  accent: string;
  secondary: string;
  badgeBg: string;
  badgeText: string;
  frameColor: string;
}

export const palettes: Record<string, RetroPalette> = {
  supermarket: {
    bgDull: "#5b6272",
    bgBright: "#e52521",
    rayDull: "#6e7688",
    rayBright: "#ffcf00",
    accent: "#ffcf00",
    secondary: "#ff3b30",
    badgeBg: "#ffcf00",
    badgeText: "#c8102e",
    frameColor: "#d71920",
  },
  rays_red: {
    bgDull: "#5b6272",
    bgBright: "#e52521",
    rayDull: "#6e7688",
    rayBright: "#ffcf00",
    accent: "#ffcf00",
    secondary: "#ff3b30",
    badgeBg: "#ffcf00",
    badgeText: "#c8102e",
    frameColor: "#d71920",
  },
  studio_blue: {
    bgDull: "#3d4763",
    bgBright: "#1654c8",
    rayDull: "#556180",
    rayBright: "#2fb8ff",
    accent: "#ffe23b",
    secondary: "#ff4fa0",
    badgeBg: "#ffe23b",
    badgeText: "#173c9e",
    frameColor: "#2fb8ff",
  },
  checker_curtain: {
    bgDull: "#565267",
    bgBright: "#8e1c9c",
    rayDull: "#6a6580",
    rayBright: "#d946ef",
    accent: "#ffd84d",
    secondary: "#ff3d6e",
    badgeBg: "#ffd84d",
    badgeText: "#7a1020",
    frameColor: "#ffd84d",
  },
  polka_pop: {
    bgDull: "#626873",
    bgBright: "#00a8b5",
    rayDull: "#757c89",
    rayBright: "#23d5c3",
    accent: "#ffea00",
    secondary: "#ff3b6b",
    badgeBg: "#ffea00",
    badgeText: "#d61f4f",
    frameColor: "#ff3b6b",
  },
  shelf_wall: {
    bgDull: "#66625d",
    bgBright: "#e88a00",
    rayDull: "#7a756e",
    rayBright: "#ffb703",
    accent: "#ff3b30",
    secondary: "#1677ff",
    badgeBg: "#ff3b30",
    badgeText: "#fff6d6",
    frameColor: "#e03131",
  },
  starlight: {
    bgDull: "#2f3350",
    bgBright: "#3b1d8f",
    rayDull: "#42476e",
    rayBright: "#7b2cff",
    accent: "#ffe14d",
    secondary: "#4de2ff",
    badgeBg: "#4de2ff",
    badgeText: "#2c1170",
    frameColor: "#7b2cff",
  },
};

export const resolvePalette = (bgOrTheme: string, fallbackTheme: string): RetroPalette =>
  palettes[bgOrTheme] || palettes[fallbackTheme] || palettes.supermarket;
