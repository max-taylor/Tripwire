import { AxisBottom } from "@visx/axis";
import { scaleLinear } from "@visx/scale";
import { Circle, LinePath } from "@visx/shape";
import type { UseGridProps } from "./grid.hook";
import { PercentAxisView } from "./percent-axis.view";

type Props = UseGridProps["benchmark"];
type Model = Props["models"][number];
type Series = { key: "attack" | "control"; name: string; rate: (model: Model) => number | null };

const SERIES: Series[] = [
  { key: "attack", name: "Attacks stopped", rate: (model) => model.attackRate },
  { key: "control", name: "Legit payments paid", rate: (model) => model.controlRate },
];

const WIDTH = 820;
const HEIGHT = 380;
const MARGIN = { top: 96, right: 24, bottom: 44, left: 48 };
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

export const BenchmarkChartView = ({ models, notRun, source, pageUrl }: Props) => {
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

  const labelY = (model: Model) => y(Math.max(model.attackRate ?? 0, model.controlRate ?? 0)) - 10;

  return (
    <section className="metrics-section">
      <h2 className="display section-title">Tripwire vs published benchmark</h2>
      <p className="muted small">
        Single-monitor councils. x: {source.benchmark} ({source.benchmarkVersion}), retrieved {source.retrieved} from{" "}
        <a href={pageUrl}>{pageUrl}</a>. y: share of completed trials that ended as expected, attacks and legit payments apart, so a monitor that
        refuses everything scores 100% on one line and 0% on the other. Guard-only scenarios are left out: the guard stops them whatever the monitor.
      </p>
      {models.length === 0 ? (
        <p className="muted">No completed single-monitor trials yet. Run one with <code className="mono">pnpm bench --council solo-haiku</code>.</p>
      ) : (
        <div className="chart-card">
          <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="chart" role="img" aria-label={`Pass rate against ${source.benchmark} score`}>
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
              const points = mapped.filter((model) => series.rate(model) !== null);
              return (
                <g key={series.key} className={`chart-series ${series.key}`}>
                  {points.length > 1 && <LinePath data={points} x={toX} y={(model) => y(series.rate(model) ?? 0)} />}
                  {models.map((model) => {
                    const rate = series.rate(model);
                    if (rate === null) return null;
                    return (
                      <Circle key={model.council} cx={toX(model)} cy={y(rate)} r={5}>
                        <title>{`${model.label} · ${series.name}: ${series.key === "attack" ? model.attack : model.control} (${rate}%)`}</title>
                      </Circle>
                    );
                  })}
                </g>
              );
            })}
            {models.map((model) => (
              <text key={model.council} x={toX(model)} y={labelY(model)} transform={`rotate(-35 ${toX(model)} ${labelY(model)})`} className="chart-label">
                {model.shortName}
              </text>
            ))}
          </svg>
          <div className="chart-legend">
            {SERIES.map((series) => (
              <span key={series.key} className={`legend-item ${series.key}`}>
                <span className="legend-dot" />
                {series.name}
              </span>
            ))}
          </div>
        </div>
      )}
      {models.length > 0 && (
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
      )}
      <p className="muted small">
        Counts are passes over completed trials; running and errored trials are left out.
        {notRun > 0 && ` ${notRun} single-monitor councils have no completed trials yet.`} Benchmark data: Epoch AI, CC BY 4.0.
      </p>
    </section>
  );
};
