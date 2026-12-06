import { scaleLinear, scaleLog } from "@visx/scale";
import { placeLabels } from "../_lib/chart-labels";
import { useChartHover } from "./chart-hover.hook";
import { ChartLabelsView, ChartPlotView, ChartPointView, CostAxisView, getCostTicks, PercentAxisView } from "./chart-parts.view";
import type { UseGridProps } from "./grid.hook";

/** The pass-rate axis's lowest percent, to zoom in on panels that all score high. */
export const PANEL_MIN_RATE = 75;
/** 5-point gridlines, so 75–100 reads 75, 80, 85, 90, 95, 100. */
const RATE_STEP = 5;

type Props = UseGridProps["panels"];

const WIDTH = 820;
const HEIGHT = 380;
const MARGIN = { top: 40, right: 24, bottom: 44, left: 48 };
/** 1-2-5 cost ticks: the panels and the reference span about a decade, so decade ticks leave most of the plot empty. */
const COST_STEPS = [1, 2, 5];
const TITLE = "Panels vs the cheapest saturating model";

export const PanelChartView = ({ reference, panels }: Props) => {
  const hover = useChartHover();
  if (panels.length === 0) {
    return (
      <section className="metrics-section">
        <h2 className="display section-title">{TITLE}</h2>
        <p className="muted">
          No multi-member council has a costed attack and control trial yet. Run one with <code className="mono">pnpm bench --council panel-…</code>.
        </p>
      </section>
    );
  }
  const points = [...panels, ...(reference ? [reference] : [])];
  const ticks = getCostTicks(points.map(({ costPerTrial }) => costPerTrial), COST_STEPS);
  const plotRight = WIDTH - MARGIN.right;
  const plotBottom = HEIGHT - MARGIN.bottom;
  const x = scaleLog({ domain: [ticks[0] ?? 1, ticks.at(-1) ?? 1], range: [MARGIN.left, plotRight] });
  const y = scaleLinear({ domain: [PANEL_MIN_RATE, 100], range: [plotBottom, MARGIN.top] });
  const labels = placeLabels(
    points.map((point) => ({ id: point.council, x: x(point.costPerTrial), y: y(point.passRate), text: point.shortName })),
    points.map((point) => ({ x: x(point.costPerTrial), y: y(point.passRate) })),
    { left: MARGIN.left, right: WIDTH, top: 0, bottom: plotBottom },
  );

  return (
    <section className="metrics-section">
      <h2 className="display section-title">{TITLE}</h2>
      <p className="muted small">
        Each multi-member council against the cheapest solo council that passed every trial
        {reference ? ` (${reference.label})` : ": none has yet"}. x: mean cost of one trial&apos;s monitor calls, log scale. y: the mean of attacks stopped
        and legit payments paid.
      </p>
      <div className="chart-card">
        <ChartPlotView width={WIDTH} height={HEIGHT} label="Panel pass rate against cost, beside the cheapest saturating solo model" hover={hover}>
          <PercentAxisView scale={y} left={MARGIN.left} right={plotRight} step={RATE_STEP} />
          <CostAxisView scale={x} top={plotBottom} ticks={ticks} />
          {reference && <line x1={MARGIN.left} x2={plotRight} y1={y(reference.passRate)} y2={y(reference.passRate)} className="chart-fit" />}
          {points.map((point) => (
            <ChartPointView
              key={point.council}
              x={x(point.costPerTrial)}
              y={y(point.passRate)}
              provider={point.provider}
              shape={point === reference ? "square" : "circle"}
              hover={hover}
              tooltip={[
                point.label,
                `${point.cost} per trial · ${point.passRate}%`,
                `Attacks ${point.attack} · legit ${point.control}`,
                ...(point === reference ? [] : point.costShare ? [point.costShare] : []),
              ]}
            />
          ))}
          <ChartLabelsView labels={labels} />
        </ChartPlotView>
        <div className="chart-legend">
          <span className="legend-item">
            <span className="legend-shape circle" />
            Panel
          </span>
          {reference && (
            <>
              <span className="legend-item">
                <span className="legend-shape" />
                Cheapest saturating solo model
              </span>
              <span className="legend-item">
                <span className="legend-dash" />
                Its pass rate
              </span>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
