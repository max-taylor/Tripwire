import type { ComponentType } from "react";
import { BenchmarkScene } from "./BenchmarkScene";
import { CloseScene } from "./CloseScene";
import { FlowScene } from "./FlowScene";
import { GridScene } from "./GridScene";
import { InboxScene } from "./InboxScene";
import { PanelsScene } from "./PanelsScene";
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
  panels: PanelsScene,
  close: CloseScene,
  text: TextScene,
};

export const getScene = (name: string) => SCENES[name] ?? TextScene;
