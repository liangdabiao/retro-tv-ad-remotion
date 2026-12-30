import React from "react";
import {Composition, Folder} from "remotion";
import {demoProject} from "./demoData";
import {RetroTvVideo} from "./RetroTvVideo";
import {PropShowcase} from "./PropShowcase";
import type {RetroTvProps} from "./types";

const calcMeta = ({props}: {props: RetroTvProps}) => ({
  durationInFrames: Math.max(1, Math.round(props.durationSeconds * props.fps)),
  fps: props.fps,
});

export const RemotionRoot: React.FC = () => (
  <Folder name="RetroTvAd">
    <Composition
      id="RetroTvAd4x3"
      component={RetroTvVideo}
      width={1440}
      height={1080}
      fps={30}
      defaultProps={demoProject}
      calculateMetadata={calcMeta}
    />
    <Composition
      id="RetroTvAd16x9"
      component={RetroTvVideo}
      width={1920}
      height={1080}
      fps={30}
      defaultProps={demoProject}
      calculateMetadata={calcMeta}
    />
    <Composition
      id="RetroTvAd9x16"
      component={RetroTvVideo}
      width={1080}
      height={1920}
      fps={30}
      defaultProps={demoProject}
      calculateMetadata={calcMeta}
    />
    <Composition
      id="PropShowcase"
      component={PropShowcase}
      width={1600}
      height={1200}
      fps={30}
      durationInFrames={90}
      defaultProps={{phase: "joy"}}
    />
  </Folder>
);
