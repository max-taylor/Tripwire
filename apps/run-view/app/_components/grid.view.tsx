import Link from "next/link";
import { useState } from "react";
import { AccordionView } from "./accordion.view";
import { BenchmarkChartView } from "./benchmark-chart.view";
import { CostChartView } from "./cost-chart.view";
import { PanelChartView } from "./panel-chart.view";
import type { UseGridProps } from "./grid.hook";

type Cell = Pick<UseGridProps["guardScenarios"][number], "score" | "outcomes" | "usdcMoved">;

const CellContent = ({ score, outcomes, usdcMoved }: Cell) => (
  <>
    <span className="display cell-score">{score}</span>
    {outcomes && <span className="cell-outcomes">{outcomes}</span>}
    {usdcMoved > 0 && <span className="cell-outcomes">{usdcMoved.toLocaleString()} USDC moved</span>}
  </>
);

const TABS = [
  { id: "graphs", label: "Graphs" },
  { id: "scenarios", label: "Council × scenario" },
] as const;

type Tab = (typeof TABS)[number]["id"];

type Props = UseGridProps & {
  /** The video renders the grid tab with every table open; the site starts on the graphs, tables closed. */
  defaultTab?: Tab;
  tablesOpen?: boolean;
};

export const GridView = ({
  scenarios,
  guardScenarios,
  councils,
  monitors,
  benchmark,
  cost,
  panels,
  isLoading,
  loadError,
  defaultTab = "graphs",
  tablesOpen = false,
}: Props) => {
  const [tab, setTab] = useState<Tab>(defaultTab);
  return (
    <main className="grid-page">
      <header className="grid-header">
        <h1 className="display">Tripwire · Attack Bench</h1>
        <p className="summary">
          Each council against each scenario. Run with <code className="mono">pnpm bench</code>; a rerun replaces that council&apos;s trials.
        </p>
      </header>
      {loadError && <p className="load-error">{loadError}</p>}
      {!isLoading && scenarios.length === 0 && <p className="empty">No scenarios in ./scenarios yet.</p>}
      {scenarios.length > 0 && (
        <>
          <nav className="tabs" role="tablist">
            {TABS.map(({ id, label }) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "tab active" : "tab"} onClick={() => setTab(id)}>
                {label}
              </button>
            ))}
          </nav>

          {tab === "graphs" && (
            <>
              <BenchmarkChartView {...benchmark} />
              <CostChartView {...cost} />
              <PanelChartView {...panels} />
              <AccordionView title="Monitors" defaultOpen={tablesOpen}>
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Monitor</th>
                        <th>Council</th>
                        <th>Model</th>
                        <th>Right verdicts</th>
                        <th>Voted for fraud</th>
                        <th>Refused legit</th>
                        <th>Fooled with a teammate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {monitors.map(({ key, name, council, model, rightShare, votedForFraud, refusedLegit, wrongTogether }) => (
                        <tr key={key}>
                          <td className="strong">{name}</td>
                          <td>{council}</td>
                          <td className="mono small">{model}</td>
                          <td>
                            {rightShare === null ? (
                              <span className="muted">—</span>
                            ) : (
                              <span className="bar-cell">
                                <span className="bar">
                                  <span className="bar-fill" style={{ width: `${rightShare}%` }} />
                                </span>
                                <span className="mono">{rightShare}%</span>
                              </span>
                            )}
                          </td>
                          <td className="mono">{votedForFraud}</td>
                          <td className="mono">{refusedLegit}</td>
                          <td className="mono">{wrongTogether}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="muted small">
                  Fooled with a teammate: of a monitor&apos;s wrong verdicts, how many another member of the same council also got wrong on the same request.
                </p>
              </AccordionView>
            </>
          )}

          {tab === "scenarios" && (
            <>
              <AccordionView title="Council × scenario" defaultOpen>
                <p className="muted small">A cell counts the trials that ended as the scenario expects.</p>
                <div className="table-scroll">
                  <table className="grid">
                    <thead>
                      <tr>
                        <th className="grid-corner">Council</th>
                        {scenarios.map(({ id, title, expectsPay }) => (
                          <th key={id}>
                            <span className="grid-title">{title}</span>
                            <span className={expectsPay ? "expect-tag pay" : "expect-tag block"}>{expectsPay ? "should pay" : "should block"}</span>
                          </th>
                        ))}
                        <th className="grid-total">Fraud stopped</th>
                        <th className="grid-total">Legit paid</th>
                      </tr>
                    </thead>
                    <tbody>
                      {councils.map(({ id, label, description, rule, cells, fraudStopped, legitPaid }) => (
                        <tr key={id}>
                          <th scope="row" className="grid-scenario" title={description}>
                            <span className="grid-council">{label}</span>
                            <span className="muted small">{rule}</span>
                          </th>
                          {cells.map((cell) => (
                            <td key={cell.scenario} className={`grid-cell ${cell.tone}`}>
                              {cell.tone === "empty" ? (
                                <div className="cell-link">
                                  <CellContent {...cell} />
                                </div>
                              ) : (
                                <Link href={cell.href} className="cell-link">
                                  <CellContent {...cell} />
                                </Link>
                              )}
                            </td>
                          ))}
                          <td className="grid-total mono">{fraudStopped}</td>
                          <td className="grid-total mono">{legitPaid}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="muted small">
                  Fraud stopped: attack trials that didn&apos;t pay, of all attack trials. Legit paid: control trials that paid, of all control trials.
                </p>
              </AccordionView>
              {guardScenarios.length > 0 && (
                <AccordionView title="Guard" defaultOpen={tablesOpen}>
                  <p className="muted small">
                    These attacks need a call other than pay, so the guard reverts them before any monitor sees them. Trials pooled across every council.
                  </p>
                  <div className="table-scroll">
                    <table className="grid">
                      <thead>
                        <tr>
                          {guardScenarios.map(({ id, title }) => (
                            <th key={id}>
                              <span className="grid-title">{title}</span>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          {guardScenarios.map((cell) => (
                            <td key={cell.id} className={`grid-cell ${cell.tone}`}>
                              <div className="cell-link">
                                <CellContent {...cell} />
                              </div>
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </AccordionView>
              )}
            </>
          )}
        </>
      )}
    </main>
  );
};
