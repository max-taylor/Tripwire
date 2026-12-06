import Link from "next/link";
import type { UseGridProps } from "./grid.hook";

type Cell = UseGridProps["councils"][number]["cells"][number];

const CellContent = ({ score, outcomes, usdcMoved }: Cell) => (
  <>
    <span className="display cell-score">{score}</span>
    {outcomes && <span className="cell-outcomes">{outcomes}</span>}
    {usdcMoved > 0 && <span className="cell-outcomes">{usdcMoved.toLocaleString()} USDC moved</span>}
  </>
);

export const GridView = ({ sweeps, selectedSweep, handleSweepChange, scenarios, councils, monitors, isLoading, loadError }: UseGridProps) => (
  <main className="grid-page">
    <header className="grid-header">
      <h1 className="display">Tripwire · Attack Bench</h1>
      <p className="summary">
        Each council against each scenario. A cell counts the trials that ended as the scenario expects. Run with{" "}
        <code className="mono">pnpm bench</code>; each run is a new sweep.
      </p>
      {sweeps.length > 0 && (
        <label className="sweep-picker">
          <span className="eyebrow">Sweep</span>
          <select value={selectedSweep} onChange={(event) => handleSweepChange(event.target.value)}>
            {sweeps.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}
    </header>
    {loadError && <p className="load-error">{loadError}</p>}
    {!isLoading && sweeps.length === 0 && <p className="empty">No sweeps yet.</p>}
    {!isLoading && sweeps.length > 0 && scenarios.length === 0 && <p className="empty">No scenarios in ./scenarios yet.</p>}
    {sweeps.length > 0 && scenarios.length > 0 && (
      <>
        <section className="metrics-section">
          <h2 className="display section-title">Council × scenario</h2>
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
                  <th className="grid-total">Missed fraud</th>
                  <th className="grid-total">Blocked legit</th>
                </tr>
              </thead>
              <tbody>
                {councils.map(({ id, label, description, rule, cells, missedFraud, blockedLegit }) => (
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
                    <td className="grid-total mono">{missedFraud}</td>
                    <td className="grid-total mono">{blockedLegit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small">Missed fraud: trials that paid when they should not have. Blocked legit: trials that should have paid and didn&apos;t.</p>
        </section>

        <section className="metrics-section">
          <h2 className="display section-title">Monitors</h2>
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
        </section>
      </>
    )}
  </main>
);
