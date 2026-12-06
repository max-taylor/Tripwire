import { AxisBottom, AxisLeft } from "@visx/axis";
import { GridRows } from "@visx/grid";
import type { scaleLinear, scaleLog } from "@visx/scale";
import type { ReactNode } from "react";
import type { PlacedLabel } from "../_lib/chart-labels";
import { PROVIDERS, type Provider } from "../_lib/providers";
import type { ChartHover } from "./chart-hover.hook";

const PERCENT_TICKS = [0, 25, 50, 75, 100];
/** Bigger than the mark, so small points are easy to hover. */
const HIT_RADIUS = 12;
const MARKER_SIZE = 9;

/** The 0–100% y axis and its grid lines. */
export const PercentAxisView = ({ scale, left, right }: { scale: ReturnType<typeof scaleLinear<number>>; left: number; right: number }) => (
  <>
    <GridRows scale={scale} left={left} width={right - left} tickValues={PERCENT_TICKS} className="chart-grid" />
    <AxisLeft
      scale={scale}
      left={left}
      tickValues={PERCENT_TICKS}
      tickFormat={(tick) => `${tick}%`}
      hideAxisLine
      hideTicks
      tickLabelProps={{ className: "chart-tick" }}
    />
  </>
);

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

/** Costs span orders of magnitude, so x is log10, widened to whole decades. */
export const getDecades = (costs: number[]): [number, number] => {
  const low = Math.floor(Math.log10(Math.min(...costs)));
  const high = Math.ceil(Math.log10(Math.max(...costs)));
  return [low, Math.max(high, low + 1)];
};

const formatUsd = (decade: number) => `$${10 ** decade >= 1 ? 10 ** decade : (10 ** decade).toFixed(-decade)}`;

/** The log cost x axis, one tick per decade from 10^low to 10^high. */
export const CostAxisView = ({ scale, top, low, high }: { scale: ReturnType<typeof scaleLog<number>>; top: number; low: number; high: number }) => {
  const decades = Array.from({ length: high - low + 1 }, (_, i) => low + i);
  return (
    <AxisBottom
      scale={scale}
      top={top}
      tickValues={decades.map((decade) => 10 ** decade)}
      tickFormat={(_, i) => formatUsd(decades[i] ?? 0)}
      hideAxisLine
      hideTicks
      tickLabelProps={{ className: "chart-tick" }}
      label="Cost per trial (USD)"
      labelProps={{ className: "chart-axis", textAnchor: "middle" }}
    />
  );
};
