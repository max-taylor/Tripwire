import { BenchmarkChartView } from "@/app/_components/benchmark-chart.view";
import { CostChartView } from "@/app/_components/cost-chart.view";
import { useGrid } from "@/app/_components/grid.hook";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { getCueFrames, progress } from "./animate";
import { ChartReveal } from "./ChartReveal";
import type { SceneProps } from "./scene.types";

const FADE_FRAMES = 15;
const CHART_WIDTH = 1600;

const CUES = ["cost", "small"] as const;
const FALLBACK_GAP = 3;

/**
 * Pass rate against capability, fading in and drawing left to right. At `cost` it fades to pass rate against cost,
 * drawn the same way; at `small` the councils below its fit line fade back, leaving those that beat their price.
 */
export const BenchmarkScene = ({ cues }: SceneProps) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { benchmark, cost } = useGrid();
  const at = getCueFrames(cues, CUES, fps, FALLBACK_GAP);
  const capabilityOut = progress(frame, at.cost - FADE_FRAMES, FADE_FRAMES);

  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: 1 - capabilityOut }}>
        <div style={{ width: CHART_WIDTH }}>
          <ChartReveal from={0} title="Pass rate vs model capability">
            <BenchmarkChartView {...benchmark} />
          </ChartReveal>
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: frame >= at.cost ? 1 : 0 }}>
        <div style={{ width: CHART_WIDTH }}>
          <ChartReveal from={at.cost} title="Pass rate vs cost per trial" dimBelowFitAt={at.small}>
            <CostChartView {...cost} />
          </ChartReveal>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
