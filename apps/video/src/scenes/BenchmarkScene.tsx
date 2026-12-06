import { BenchmarkChartView } from "@/app/_components/benchmark-chart.view";
import { CostChartView } from "@/app/_components/cost-chart.view";
import { useGrid } from "@/app/_components/grid.hook";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { CLAMP, getCueFrames, progress } from "./animate";
import { ChartReveal } from "./ChartReveal";
import type { SceneProps } from "./scene.types";

const FADE_FRAMES = 15;
const CHART_WIDTH = 1600;
/** Held on the whole capability chart once drawn, before pushing in on the frontier. */
const FRONTIER_AT = 90;
const ZOOM_FRAMES = 45;
const ZOOM_SCALE = 1.7;
/** Where to push in, as fractions of the chart card: the frontier models near 100%, then the cheap models that score well. */
const FRONTIER = { x: 0.75, y: 0.16 };
const CHEAP = { x: 0.48, y: 0.23 };

const CUES = ["cost", "small", "families"] as const;
const FALLBACK_GAP = 3;

/**
 * Pass rate against capability, fading in and drawing left to right, then pushing in on the frontier. At `cost` it
 * fades to pass rate against cost, pushes in on the cheap models that score well at `small`, and pulls back at `families`.
 */
export const BenchmarkScene = ({ cues }: SceneProps) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { benchmark, cost } = useGrid();
  const at = getCueFrames(cues, CUES, fps, FALLBACK_GAP);
  const capabilityOut = progress(frame, at.cost - FADE_FRAMES, FADE_FRAMES);

  const frontierZoom = interpolate(progress(frame, FRONTIER_AT, ZOOM_FRAMES), [0, 1], [1, ZOOM_SCALE]);
  const cheapZoom = interpolate(frame, [at.small, at.small + ZOOM_FRAMES, at.families, at.families + ZOOM_FRAMES], [1, ZOOM_SCALE, ZOOM_SCALE, 1], CLAMP);

  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: 1 - capabilityOut }}>
        <div style={{ width: CHART_WIDTH }}>
          <ChartReveal from={0} zoom={{ scale: frontierZoom, ...FRONTIER }}>
            <BenchmarkChartView {...benchmark} />
          </ChartReveal>
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: frame >= at.cost ? 1 : 0 }}>
        <div style={{ width: CHART_WIDTH }}>
          <ChartReveal from={at.cost} zoom={{ scale: cheapZoom, ...CHEAP }}>
            <CostChartView {...cost} />
          </ChartReveal>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
