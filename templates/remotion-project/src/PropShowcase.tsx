import React from "react";
import {AbsoluteFill, useCurrentFrame} from "remotion";
import {PROP_ARCHETYPES, PropSvg} from "./propsLibrary";
import {ensureFontsLoaded, fonts} from "./theme";

const CN_NAMES: Record<string, string> = {
  telephone: "拨盘电话",
  fan: "铁皮台扇",
  cassette: "磁带收录机",
  riceCooker: "电饭煲",
  thermos: "铁皮热水瓶",
  alarmClock: "双铃闹钟",
  tv: "木壳彩电",
  camera: "胶片相机",
  sewingMachine: "缝纫机",
  typewriter: "机械打字机",
  calculator: "太阳能计算器",
  kettle: "搪瓷烧水壶",
  gameConsole: "红白游戏机",
  lamp: "拉绳台灯",
  iron: "电熨斗",
  productBox: "立体礼盒",
};

export const PropShowcase: React.FC<{phase?: "trouble" | "joy"}> = ({phase = "joy"}) => {
  ensureFontsLoaded();
  const f = useCurrentFrame();
  const cols = 4;
  return (
    <AbsoluteFill style={{backgroundColor: "#ece6d8", fontFamily: fonts.sans}}>
      {PROP_ARCHETYPES.map((key, i) => {
        const cx = (i % cols) * 400;
        const cy = Math.floor(i / cols) * 300;
        return (
          <div
            key={key}
            style={{
              position: "absolute",
              left: cx + 10,
              top: cy + 10,
              width: 380,
              height: 280,
              background: "linear-gradient(160deg, #fffdf8, #e2d9c6)",
              borderRadius: 18,
              border: "3px solid #3a2a1e",
              boxShadow: "0 8px 0 rgba(58,42,30,0.18)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              overflow: "hidden",
            }}
          >
            <div style={{height: 228, display: "flex", alignItems: "center", justifyContent: "center"}}>
              <PropSvg type={key} phase={phase} frame={f + 12} width={240} height={216} />
            </div>
            <div style={{fontSize: 20, color: "#2b1d16", fontWeight: 700}}>{CN_NAMES[key] || key}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
