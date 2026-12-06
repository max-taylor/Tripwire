import { BenchmarkChartView } from "@/app/_components/benchmark-chart.view";
import { CostChartView } from "@/app/_components/cost-chart.view";
import { type UseGridProps, useGrid } from "@/app/_components/grid.hook";
import { fitLogLine, getCostFrontier } from "@/app/_lib/metrics";
import { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { getCueFrames, progress } from "./animate";
import { ChartReveal } from "./ChartReveal";
import type { SceneProps } from "./scene.types";

const FADE_FRAMES = 15;
const CHART_WIDTH = 1600;

const CUES = ["cost", "small", "deepseek"] as const;
const FALLBACK_GAP = 3;
/** The council the narration names at the `deepseek` cue. */
const HIGHLIGHTED = "solo-deepseek-flash";

/** The cost chart with solo councils only: the panels come later in the video. Labels and fit are recomputed without them. */
const toSoloCost = ({ cost, panels }: UseGridProps) => {
  const panelIds = new Set(panels.panels.map(({ council }) => council));
  const councils = cost.councils.filter(({ council }) => !panelIds.has(council));
  const frontier = getCostFrontier(councils.map(({ council, costPerTrial, passRate }) => ({ id: council, cost: costPerTrial, rate: passRate })));
  return {
    ...cost,
    councils,
    labelled: frontier.includes(HIGHLIGHTED) ? frontier : [...frontier, HIGHLIGHTED],
    fit: fitLogLine(councils.map(({ costPerTrial, passRate }) => ({ x: costPerTrial, y: passRate }))),
  };
};

/**
 * Pass rate against capability, fading in and drawing left to right. At `cost` it fades to pass rate against cost,
 * drawn the same way; at `small` the councils below its fit line fade back, leaving those that beat their price;
 * at `deepseek` everything but DeepSeek V4 Flash fades back.
 */
export const BenchmarkScene = ({ cues }: SceneProps) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const grid = useGrid();
  const soloCost = useMemo(() => toSoloCost(grid), [grid]);
  const highlightIndex = soloCost.councils.findIndex(({ council }) => council === HIGHLIGHTED);
  const highlightLabel = soloCost.councils[highlightIndex]?.shortName;
  const at = getCueFrames(cues, CUES, fps, FALLBACK_GAP);
  const capabilityOut = progress(frame, at.cost - FADE_FRAMES, FADE_FRAMES);

  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: 1 - capabilityOut }}>
        <div style={{ width: CHART_WIDTH }}>
          <ChartReveal from={0} title="Pass rate vs model capability">
            <BenchmarkChartView {...grid.benchmark} />
          </ChartReveal>
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: frame >= at.cost ? 1 : 0 }}>
        <div style={{ width: CHART_WIDTH }}>
          <ChartReveal
            from={at.cost}
            title="Pass rate vs cost per trial"
            dimBelowFitAt={at.small}
            highlight={highlightLabel === undefined ? undefined : { at: at.deepseek, points: [{ index: highlightIndex, label: highlightLabel }] }}
          >
            <CostChartView {...soloCost} />
          </ChartReveal>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
