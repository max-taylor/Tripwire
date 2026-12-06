import { AccordionView } from "./accordion.view";
import { scaleLinear, scaleLog } from "@visx/scale";
import { LinePath } from "@visx/shape";
import { placeLabels } from "../_lib/chart-labels";
import { useChartHover } from "./chart-hover.hook";
import { ChartLabelsView, ChartPlotView, ChartPointView, CostAxisView, getCostTicks, PercentAxisView, ProviderLegendView } from "./chart-parts.view";
import type { UseGridProps } from "./grid.hook";

type Props = UseGridProps["cost"];

const WIDTH = 820;
const HEIGHT = 380;
/** Keeps the fit line inside 0–100%. */
const PLOT_CLIP = "cost-chart-plot";
const MARGIN = { top: 56, right: 24, bottom: 44, left: 48 };

export const CostChartView = ({ councils, labelled, fit, notCosted }: Props) => {
  const hover = useChartHover();
  if (councils.length === 0) {
    return (
      <section className="metrics-section">
        <h2 className="display section-title">Cost vs pass rate</h2>
        <p className="muted">No trials with a recorded cost yet. Trials record cost from this version of the bench on.</p>
      </section>
    );
  }
  const ticks = getCostTicks(councils.map((council) => council.costPerTrial));
  const plotRight = WIDTH - MARGIN.right;
  const plotBottom = HEIGHT - MARGIN.bottom;
  const x = scaleLog({ domain: [ticks[0] ?? 1, ticks.at(-1) ?? 1], range: [MARGIN.left, plotRight] });
  const y = scaleLinear({ domain: [0, 100], range: [plotBottom, MARGIN.top] });
  const labels = placeLabels(
    labelled.flatMap((id) => {
      const council = councils.find((each) => each.council === id);
      return council ? [{ id, x: x(council.costPerTrial), y: y(council.passRate), text: council.shortName }] : [];
    }),
    councils.map((council) => ({ x: x(council.costPerTrial), y: y(council.passRate) })),
    { left: MARGIN.left, right: WIDTH, top: 0, bottom: plotBottom },
  );
  /** The fit spans the plotted costs only: no extrapolation past the data. */
  const fitEnds = [councils[0]?.costPerTrial ?? 0, councils.at(-1)?.costPerTrial ?? 0];

  return (
    <section className="metrics-section">
      <h2 className="display section-title">Cost vs pass rate</h2>
      <p className="muted small">
        Every council with a recorded cost. x: mean OpenRouter cost of one trial&apos;s monitor calls, log scale. y: the mean of attacks stopped and legit
        payments paid, so a council that refuses everything scores 50%, not 100%. Guard-only scenarios are left out.
      </p>
      <div className="chart-card">
        <ChartPlotView width={WIDTH} height={HEIGHT} label="Pass rate against cost per trial" hover={hover}>
          <PercentAxisView scale={y} left={MARGIN.left} right={plotRight} />
          <CostAxisView scale={x} top={plotBottom} ticks={ticks} />
          <clipPath id={PLOT_CLIP}>
            <rect x={MARGIN.left} y={MARGIN.top} width={plotRight - MARGIN.left} height={plotBottom - MARGIN.top} />
          </clipPath>
          {fit && (
            <LinePath
              clipPath={`url(#${PLOT_CLIP})`}
              data={fitEnds}
              x={(cost) => x(cost)}
              y={(cost) => y(fit.intercept + fit.slope * Math.log10(cost))}
              className="chart-fit"
            />
          )}
          {councils.map((council) => (
            <ChartPointView
              key={council.council}
              x={x(council.costPerTrial)}
              y={y(council.passRate)}
              provider={council.provider}
              hover={hover}
              tooltip={[council.label, `${council.cost} per trial · ${council.passRate}%`, `Attacks ${council.attack} · legit ${council.control}`]}
            />
          ))}
          <ChartLabelsView labels={labels} />
        </ChartPlotView>
        <div className="chart-legend">
          <ProviderLegendView providers={councils.map(({ provider }) => provider)} />
          {fit && (
            <span className="legend-item">
              <span className="legend-dash" />
              Best fit (least squares on log cost)
            </span>
          )}
          <span className="legend-note">Labelled: no council is both cheaper and better</span>
        </div>
      </div>
      <AccordionView title="Councils" className="accordion table-accordion">
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Council</th>
                <th>Cost per trial</th>
                <th>Pass rate</th>
                <th>Attacks stopped</th>
                <th>Legit paid</th>
              </tr>
            </thead>
            <tbody>
              {councils.map((council) => (
                <tr key={council.council}>
                  <td className="strong">{council.label}</td>
                  <td className="mono">{council.cost}</td>
                  <td className="mono">{council.passRate}%</td>
                  <td className="mono">{council.attack}</td>
                  <td className="mono">{council.control}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AccordionView>
      {notCosted > 0 && <p className="muted small">{notCosted} councils have no trials with a recorded cost yet.</p>}
    </section>
  );
};
