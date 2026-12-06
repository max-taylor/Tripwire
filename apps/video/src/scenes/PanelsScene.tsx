import { useGrid } from "@/app/_components/grid.hook";
import { PanelChartView } from "@/app/_components/panel-chart.view";
import { usePolling } from "@/hooks/use-polling";
import type { Grid } from "@/lib/runs.types";
import { type RefObject, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { getCueFrames, progress } from "./animate";
import { ChartReveal } from "./ChartReveal";
import { DrawnLine, lerp, type Point } from "./FlowParts";
import { toBox } from "./measure";
import { getPanelLineup } from "./panel-lineup";
import { type PanelRow, PanelTable } from "./PanelTable";
import type { SceneProps } from "./scene.types";

const CUES = ["pick", "chart", "best"] as const;
const FALLBACK_GAP = 4;
const FADE_FRAMES = 15;
const CHART_WIDTH = 1600;
/** The panel the narration names at `best`. */
const BEST = "panel-qwen-pair";

/** A colour per model, the same in every panel it sits in. */
const MODEL_COLORS = ["var(--seat-0)", "var(--seat-1)", "var(--seat-2)", "var(--accent)", "var(--link)", "var(--miss)"];
/** The y axis's lowest percent: every panel scores well above it. */
const CHART_MIN_RATE = 80;
/** Frames between table rows, and for a row's pass rate bar to fill. */
const ROW_STAGGER = 12;
const FILL_FRAMES = 30;
/** Frames after `best` before the line to the reference starts, and the frames it takes to draw. */
const LINE_DELAY = 15;
const LINE_FRAMES = 20;

/** The centre of each `.chart-point` in `indexes`, in the root's pixels, once the chart is laid out. */
const usePointCentres = (root: RefObject<HTMLDivElement | null>, indexes: number[]) => {
  const [centres, setCentres] = useState<Point[] | null>(null);
  useLayoutEffect(() => {
    if (!root.current) return;
    const hits = root.current.querySelectorAll(".chart-point .chart-hit");
    const boxes = indexes.map((index) => hits[index] && toBox(root.current as HTMLDivElement, hits[index]));
    if (boxes.some((box) => !box)) return;
    const next = boxes.flatMap((box) => (box ? [{ x: box.left + box.width / 2, y: box.top + box.height / 2 }] : []));
    if (JSON.stringify(next) !== JSON.stringify(centres)) setCentres(next);
  });
  return centres;
};

/**
 * Cheap monitors paired into panels, then the panels' pass rate against cost. At `pick` a table of the panels slides in,
 * best first, each row's pass rate bar filling. At `chart` the panel chart draws in; at `best` all but the best panel and the cheapest
 * saturating solo model fade back, and a line joins the two, labelled with how many times cheaper the panel is.
 */
export const PanelsScene = ({ cues }: SceneProps) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const grid = useGrid();
  const { data } = usePolling<Grid>("/api/runs");
  const lineup = useMemo(() => getPanelLineup(data?.councils ?? []), [data?.councils]);
  const at = getCueFrames(cues, CUES, fps, FALLBACK_GAP);
  const chartRoot = useRef<HTMLDivElement>(null);

  const { panels, reference } = grid.panels;
  const rows = useMemo(
    () =>
      lineup.panels
        .flatMap(({ council, members }): PanelRow[] => {
          const panel = panels.find((each) => each.council === council);
          if (!panel) return [];
          const named = members.map((solo) => ({ name: lineup.solos[solo] ?? "", color: MODEL_COLORS[solo % MODEL_COLORS.length] ?? "var(--ink)" }));
          return [{ council, members: named, attack: panel.attack, control: panel.control, passRate: panel.passRate, cost: panel.cost }];
        })
        .sort((a, b) => b.passRate - a.passRate),
    [lineup, panels],
  );
  const bestIndex = panels.findIndex(({ council }) => council === BEST);
  const best = panels[bestIndex];
  const centres = usePointCentres(chartRoot, best && reference ? [bestIndex, panels.length] : []);
  const cheaper = best && reference ? Math.round((reference.costPerTrial / best.costPerTrial) * 10) / 10 : null;
  const line = progress(frame, at.best + LINE_DELAY, LINE_FRAMES);
  const mid = centres?.[0] && centres[1] ? lerp(centres[0], centres[1], 0.5) : null;
  const tableOut = progress(frame, at.chart - FADE_FRAMES, FADE_FRAMES);

  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ opacity: (1 - tableOut) * progress(frame, 0, FADE_FRAMES) }}>
        <h2 className="display" style={{ fontSize: 56, margin: 0, position: "absolute", top: 110, width: "100%", textAlign: "center" }}>
          Panels of cheap monitors
        </h2>
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", paddingTop: 120 }}>
          <PanelTable
            rows={rows}
            appear={rows.map((_, index) => progress(frame, at.pick + index * ROW_STAGGER, FADE_FRAMES))}
            fill={rows.map((_, index) => progress(frame, at.pick + index * ROW_STAGGER + FADE_FRAMES, FILL_FRAMES))}
          />
        </AbsoluteFill>
      </AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: frame >= at.chart ? 1 : 0 }}>
        <div ref={chartRoot} style={{ width: CHART_WIDTH, position: "relative" }}>
          <ChartReveal
            from={at.chart}
            title="Panels vs the cheapest frontier model"
            highlight={
              best && reference
                ? { at: at.best, points: [{ index: bestIndex, label: best.shortName }, { index: panels.length, label: reference.shortName }] }
                : undefined
            }
          >
            <PanelChartView {...grid.panels} minRate={CHART_MIN_RATE} />
          </ChartReveal>
          {mid && centres?.[0] && centres[1] && (
            <>
              <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible", pointerEvents: "none" }}>
                <DrawnLine from={centres[0]} to={centres[1]} drawn={line} color="var(--ink)" curve={60} />
              </svg>
              <div
                className="display"
                style={{
                  position: "absolute",
                  left: mid.x,
                  top: mid.y,
                  transform: "translateX(-5%)",
                  marginTop: 24,
                  fontSize: 40,
                  color: "var(--ink)",
                  whiteSpace: "nowrap",
                  opacity: progress(frame, at.best + LINE_DELAY + LINE_FRAMES, FADE_FRAMES),
                }}
              >
                {cheaper}× cheaper
              </div>
              <div
                className="mono"
                style={{
                  position: "absolute",
                  left: centres[0].x,
                  top: centres[0].y + 36,
                  transform: "translateX(-20%)",
                  fontSize: 24,
                  color: "var(--ink)",
                  background: "var(--card)",
                  padding: "4px 10px",
                  borderRadius: 8,
                  whiteSpace: "nowrap",
                  opacity: progress(frame, at.best, FADE_FRAMES),
                }}
              >
                {best?.passRate}% · {best?.cost}
              </div>
            </>
          )}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
