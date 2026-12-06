import { BenchmarkChartView } from "@/app/_components/benchmark-chart.view";
import { useGrid } from "@/app/_components/grid.hook";
import { interpolate, useCurrentFrame } from "remotion";
import { Camera, type Shot } from "../Camera";
import type { SceneProps } from "./scene.types";

const PAGE_WIDTH = 1500;
const PADDING = 48;
const FADE_FRAMES = 15;
/** The chart: the top of the section. */
const CHART: Omit<Shot, "at"> = { scale: 1.1, x: PAGE_WIDTH / 2, y: 500 };
/** The table of scores under the chart. */
const TABLE: Omit<Shot, "at"> = { scale: 1.1, x: PAGE_WIDTH / 2, y: 1150 };

/** Pass rate against each model's capability score. Optional cue: `table` pans down to the scores. */
export const BenchmarkScene = ({ cues }: SceneProps) => {
  const { benchmark } = useGrid();
  const opacity = interpolate(useCurrentFrame(), [0, FADE_FRAMES], [0, 1], { extrapolateRight: "clamp" });
  const shots: Shot[] = [{ at: 0, ...CHART }];
  if (cues.table !== undefined) shots.push({ at: cues.table, ...TABLE });
  return (
    <div style={{ opacity }}>
      <Camera shots={shots} width={PAGE_WIDTH}>
        <div style={{ padding: PADDING }}>
          <BenchmarkChartView {...benchmark} />
        </div>
      </Camera>
    </div>
  );
};
