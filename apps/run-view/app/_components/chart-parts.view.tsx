import { AxisBottom, AxisLeft } from "@visx/axis";
import { GridRows } from "@visx/grid";
import type { scaleLinear, scaleLog } from "@visx/scale";
import type { ReactNode } from "react";
import type { PlacedLabel } from "../_lib/chart-labels";
import { PROVIDERS, type Provider } from "../_lib/providers";
import type { ChartHover } from "./chart-hover.hook";

/** Gridlines and labels: five evenly spaced, from the scale's lowest percent to its highest, unless a chart sets its own step. */
const PERCENT_TICK_COUNT = 5;
/** Bigger than the mark, so small points are easy to hover. */
const HIT_RADIUS = 12;
const MARKER_SIZE = 9;

/** The percent y axis and its grid lines. */
export const PercentAxisView = ({ scale, left, right, step }: { scale: ReturnType<typeof scaleLinear<number>>; left: number; right: number; step?: number }) => {
  const [low = 0, high = 100] = scale.domain();
  const gap = step ?? (high - low) / (PERCENT_TICK_COUNT - 1);
  const ticks = Array.from({ length: Math.round((high - low) / gap) + 1 }, (_, index) => low + index * gap);
  return (
    <>
      <GridRows scale={scale} left={left} width={right - left} tickValues={ticks} className="chart-grid" />
      <AxisLeft
        scale={scale}
        left={left}
        tickValues={ticks}
        tickFormat={(tick) => `${tick}%`}
        hideAxisLine
        hideTicks
        tickLabelProps={{ className: "chart-tick" }}
      />
    </>
  );
};

type PointProps = { x: number; y: number; provider: Provider; shape?: "circle" | "square"; tooltip: string[]; hover: ChartHover };

/** One data point, filled with its provider's color, with a hit area that opens the tooltip. */
export const ChartPointView = ({ x, y, provider, shape = "circle", tooltip, hover }: PointProps) => (
  <g className={`chart-point provider-${provider}`} onMouseEnter={() => hover.showHover(x, y, tooltip)} onMouseLeave={hover.hideHover}>
    <circle cx={x} cy={y} r={HIT_RADIUS} className="chart-hit" />
    {shape === "circle" ? (
      <circle cx={x} cy={y} r={MARKER_SIZE / 2 + 0.5} />
    ) : (
      <rect x={x - MARKER_SIZE / 2} y={y - MARKER_SIZE / 2} width={MARKER_SIZE} height={MARKER_SIZE} />
    )}
  </g>
);

export const ChartLabelsView = ({ labels }: { labels: PlacedLabel[] }) => (
  <g>
    {labels.map((label) => (
      <g key={label.id}>
        {label.leaderTo && <line x1={label.x} y1={label.y} x2={label.leaderTo.x} y2={label.leaderTo.y} className="chart-leader" />}
        <text x={label.labelX} y={label.labelY} textAnchor={label.anchor} className="chart-label">
          {label.text}
        </text>
      </g>
    ))}
  </g>
);

/** The SVG plus its hover tooltip, placed in viewBox units so it tracks the chart at any width. */
export const ChartPlotView = ({ width, height, label, hover, children }: { width: number; height: number; label: string; hover: ChartHover; children: ReactNode }) => (
  <div className="chart-plot">
    <svg viewBox={`0 0 ${width} ${height}`} className="chart" role="img" aria-label={label}>
      {children}
    </svg>
    {hover.hover && (
      <div className="chart-tooltip" style={{ left: `${(hover.hover.x / width) * 100}%`, top: `${(hover.hover.y / height) * 100}%` }}>
        {hover.hover.lines.map((line) => (
          <div key={line}>{line}</div>
        ))}
      </div>
    )}
  </div>
);

/** A legend entry for each provider on the chart, in the fixed color order. */
export const ProviderLegendView = ({ providers }: { providers: Provider[] }) => (
  <>
    {PROVIDERS.filter(({ id }) => providers.includes(id)).map(({ id, label }) => (
      <span key={id} className={`legend-item provider-${id}`}>
        <span className="legend-dot" />
        {label}
      </span>
    ))}
  </>
);

/**
 * Ticks for a log cost axis, each a multiple in `steps` of a power of ten: from the decade below the cheapest cost
 * to the first tick at or above the dearest. `[1]` gives one tick per decade; `[1, 2, 5]` fits the axis tighter.
 */
export const getCostTicks = (costs: number[], steps: number[] = [1]): number[] => {
  const max = Math.max(...costs);
  const ticks: number[] = [];
  const isDone = () => ticks.length >= 2 && (ticks.at(-1) ?? 0) >= max;
  for (let decade = Math.floor(Math.log10(Math.min(...costs))); !isDone(); decade++) {
    for (const step of steps) if (!isDone()) ticks.push(step * 10 ** decade);
  }
  return ticks;
};

const formatUsd = (value: number) => `$${value >= 1 ? value : value.toFixed(-Math.floor(Math.log10(value)))}`;

/** The log cost x axis, labelled at `ticks`. */
export const CostAxisView = ({ scale, top, ticks }: { scale: ReturnType<typeof scaleLog<number>>; top: number; ticks: number[] }) => {
  return (
    <AxisBottom
      scale={scale}
      top={top}
      tickValues={ticks}
      tickFormat={(value) => formatUsd(Number(value))}
      hideAxisLine
      hideTicks
      tickLabelProps={{ className: "chart-tick" }}
      label="Cost per trial (USD)"
      labelProps={{ className: "chart-axis", textAnchor: "middle" }}
    />
  );
};
