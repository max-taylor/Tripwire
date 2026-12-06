import { useRunView } from "@/app/runs/[scenario]/[council]/[trial]/_components/run-view.hook";
import { RunViewView } from "@/app/runs/[scenario]/[council]/[trial]/_components/run-view.view";
import { useLayoutEffect, useRef } from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { SceneProps } from "./scene.types";

/** The run view's scrolling columns: inbox and group chat. */
const SCROLLED = [".context", ".trace"];

/** One trial's trace. `arg` is `<scenario>/<council>/<trial>`. Optional cue: `scroll` starts scrolling both columns to the end. */
export const TraceScene = ({ arg = "", cues }: SceneProps) => {
  const [scenario = "", council = "", trial = "0"] = arg.split("/");
  const props = useRunView({ scenario, council, trial: Number(trial) });
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const root = useRef<HTMLDivElement>(null);
  const start = Math.min(cues.scroll ?? 0, durationInFrames - 2);
  const progress = interpolate(frame, [start, durationInFrames - 1], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  useLayoutEffect(() => {
    for (const selector of SCROLLED) {
      const column = root.current?.querySelector<HTMLElement>(selector);
      if (column) column.scrollTop = progress * (column.scrollHeight - column.clientHeight);
    }
  }, [progress]);

  return (
    <div ref={root}>
      <RunViewView {...props} />
    </div>
  );
};
