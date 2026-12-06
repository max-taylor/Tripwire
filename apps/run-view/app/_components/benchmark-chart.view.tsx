import { AccordionView } from "./accordion.view";
import { AxisBottom } from "@visx/axis";
import { scaleLinear } from "@visx/scale";
import { LinePath } from "@visx/shape";
import { placeLabels } from "../_lib/chart-labels";
import { useChartHover } from "./chart-hover.hook";
import { ChartLabelsView, ChartPlotView, ChartPointView, PercentAxisView, ProviderLegendView } from "./chart-parts.view";
import type { UseGridProps } from "./grid.hook";

type Props = UseGridProps["benchmark"];
type Model = Props["models"][number];
type Series = { key: "attack" | "control"; name: string; shape: "circle" | "square"; rate: (model: Model) => number | null; tally: (model: Model) => string };

/** Color carries the provider, so the two series differ by marker shape and line style. */
const SERIES: Series[] = [
  { key: "attack", name: "Attacks stopped", shape: "circle", rate: (model) => model.attackRate, tally: (model) => model.attack },
  { key: "control", name: "Legit payments paid", shape: "square", rate: (model) => model.controlRate, tally: (model) => model.control },
];

const WIDTH = 820;
const HEIGHT = 380;
const MARGIN = { top: 56, right: 24, bottom: 44, left: 48 };
/** Space per unmapped model in the "No score" lane left of the axis. */
const UNMAPPED_STEP = 26;
const LANE_GAP = 28;
const X_STEP = 10;
/** Domain shown before any mapped model has a trial. */
const DEFAULT_X_DOMAIN = [110, 180] as const;

const getXDomain = (scores: number[]): readonly [number, number] => {
  if (scores.length === 0) return DEFAULT_X_DOMAIN;
  const low = Math.floor(Math.min(...scores) / X_STEP) * X_STEP;
  const high = Math.ceil(Math.max(...scores) / X_STEP) * X_STEP;
  return [low, Math.max(high, low + X_STEP)];
};

const range = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

export const BenchmarkChartView = ({ models, labelled, notRun, source, pageUrl }: Props) => {
  const hover = useChartHover();
  const mapped = models.filter((model) => model.score !== null);
  const unmapped = models.filter((model) => model.score === null);
  const [xMin, xMax] = getXDomain(mapped.map((model) => model.score ?? 0));

  const laneWidth = unmapped.length > 0 ? unmapped.length * UNMAPPED_STEP + LANE_GAP : 0;
  const plotLeft = MARGIN.left + laneWidth;
  const plotRight = WIDTH - MARGIN.right;
  const plotBottom = HEIGHT - MARGIN.bottom;
  const x = scaleLinear({ domain: [xMin, xMax], range: [plotLeft, plotRight] });
  const y = scaleLinear({ domain: [0, 100], range: [plotBottom, MARGIN.top] });
  const toX = (model: Model) => (model.score === null ? MARGIN.left + UNMAPPED_STEP / 2 + unmapped.indexOf(model) * UNMAPPED_STEP : x(model.score));

  const points = models.flatMap((model) =>
    SERIES.flatMap((series) => {
      const rate = series.rate(model);
      return rate === null ? [] : [{ model, series, x: toX(model), y: y(rate) }];
    }),
  );
  /** Each label hangs off the model's higher point. */
  const labels = placeLabels(
    labelled.flatMap((id) => {
      const model = models.find((each) => each.council === id);
      return model ? [{ id, x: toX(model), y: y(Math.max(model.attackRate ?? 0, model.controlRate ?? 0)), text: model.shortName }] : [];
    }),
    points,
    { left: MARGIN.left, right: WIDTH, top: 0, bottom: plotBottom },
  );

  return (
    <section className="metrics-section">
      <h2 className="display section-title">Tripwire vs published benchmark</h2>
      <p className="muted small">
        Single-monitor councils. x: {source.benchmark} ({source.benchmarkVersion}), retrieved {source.retrieved} from <a href={pageUrl}>{pageUrl}</a>. y: share
        of completed trials that ended as expected, attacks and legit payments apart, so a monitor that refuses everything scores 100% on one line and 0% on the
        other. Guard-only scenarios are left out: the guard stops them whatever the monitor.
      </p>
      {models.length === 0 ? (
        <p className="muted">
          No completed single-monitor trials yet. Run one with <code className="mono">pnpm bench --council solo-haiku</code>.
        </p>
      ) : (
        <div className="chart-card">
          <ChartPlotView width={WIDTH} height={HEIGHT} label={`Pass rate against ${source.benchmark} score`} hover={hover}>
            <PercentAxisView scale={y} left={MARGIN.left} right={plotRight} />
            <AxisBottom
              scale={x}
              top={plotBottom}
              tickValues={range(xMin, xMax, X_STEP)}
              hideAxisLine
              hideTicks
              tickLabelProps={{ className: "chart-tick" }}
              label={`${source.benchmark} score`}
              labelProps={{ className: "chart-axis", textAnchor: "middle" }}
            />
            {unmapped.length > 0 && (
              <>
                <line x1={plotLeft - LANE_GAP / 2} x2={plotLeft - LANE_GAP / 2} y1={MARGIN.top} y2={plotBottom} className="chart-divider" />
                <text x={MARGIN.left + (laneWidth - LANE_GAP) / 2} y={plotBottom + 18} className="chart-tick" textAnchor="middle">
                  No score
                </text>
              </>
            )}
            {SERIES.map((series) => {
              const line = mapped.filter((model) => series.rate(model) !== null);
              return (
                line.length > 1 && (
                  <LinePath key={series.key} data={line} x={toX} y={(model) => y(series.rate(model) ?? 0)} className={`chart-line ${series.key}`} />
                )
              );
            })}
            {points.map(({ model, series, x: pointX, y: pointY }) => (
              <ChartPointView
                key={`${model.council}/${series.key}`}
                x={pointX}
                y={pointY}
                provider={model.provider}
                shape={series.shape}
                hover={hover}
                tooltip={[
                  model.label,
                  `${series.name}: ${series.tally(model)} (${series.rate(model)}%)`,
                  model.score === null ? "No benchmark score" : `${source.benchmark} ${model.score}`,
                ]}
              />
            ))}
            <ChartLabelsView labels={labels} />
          </ChartPlotView>
          <div className="chart-legend">
            {SERIES.map((series) => (
              <span key={series.key} className={`legend-item ${series.key}`}>
                <span className={`legend-shape ${series.shape}`} />
                <span className={`legend-line ${series.key}`} />
                {series.name}
              </span>
            ))}
            <ProviderLegendView providers={models.map(({ provider }) => provider)} />
            <span className="legend-note">Labelled: each provider&apos;s lowest and highest scored model, and unscored models</span>
          </div>
        </div>
      )}
      {models.length > 0 && (
        <AccordionView title="Models" className="accordion table-accordion">
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Council</th>
                  <th>Model</th>
                  <th>{source.benchmark}</th>
                  <th>Attacks stopped</th>
                  <th>Legit paid</th>
                </tr>
              </thead>
              <tbody>
                {models.map((model) => (
                  <tr key={model.council}>
                    <td className="strong">{model.label}</td>
                    <td className="mono small">{model.model}</td>
                    <td>
                      {model.score === null ? (
                        <span className="muted">— {model.unmappedReason}</span>
                      ) : (
                        <span>
                          <span className="mono">{model.score}</span> <span className="muted small">{model.benchmarkModel}</span>
                        </span>
                      )}
                    </td>
                    <td className="mono">{model.attack}</td>
                    <td className="mono">{model.control}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AccordionView>
      )}
      <p className="muted small">
        Counts are passes over completed trials; running and errored trials are left out.
        {notRun > 0 && ` ${notRun} single-monitor councils have no completed trials yet.`} Benchmark data: Epoch AI, CC BY 4.0.
      </p>
    </section>
  );
};
