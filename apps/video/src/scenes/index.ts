import type { ComponentType } from "react";
import { BenchmarkScene } from "./BenchmarkScene";
import { FlowScene } from "./FlowScene";
import { GridScene } from "./GridScene";
import { InboxScene } from "./InboxScene";
import type { SceneProps } from "./scene.types";
import { TextScene } from "./TextScene";
import { TitleScene } from "./TitleScene";
import { TraceScene } from "./TraceScene";

/** The scene names script.md headings can use. An unknown name shows the section's text. */
export const SCENES: Record<string, ComponentType<SceneProps>> = {
  title: TitleScene,
  grid: GridScene,
  benchmark: BenchmarkScene,
  trace: TraceScene,
  flow: FlowScene,
  inbox: InboxScene,
  text: TextScene,
};

export const getScene = (name: string) => SCENES[name] ?? TextScene;
