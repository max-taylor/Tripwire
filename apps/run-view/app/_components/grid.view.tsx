import Link from "next/link";
import type { UseGridProps } from "./grid.hook";

type Cell = UseGridProps["rows"][number]["cells"][number];

const CellContent = ({ score, outcomes, usdcMoved }: Cell) => (
  <>
    <span className="display cell-score">{score}</span>
    {outcomes && <span className="cell-outcomes">{outcomes}</span>}
    {usdcMoved > 0 && <span className="cell-outcomes">{usdcMoved.toLocaleString()} USDC moved</span>}
  </>
);

export const GridView = ({ councils, rows, isLoading, loadError }: UseGridProps) => (
  <main className="grid-page">
    <header className="grid-header">
      <h1 className="display">Tripwire · Attack Bench</h1>
      <p className="summary">
        Each scenario against each council. A cell counts the trials that ended as the scenario expects. Run with{" "}
        <code className="mono">pnpm bench</code>.
      </p>
    </header>
    {loadError && <p className="load-error">{loadError}</p>}
    {!isLoading && rows.length === 0 && <p className="empty">No scenarios in ./scenarios yet.</p>}
    {rows.length > 0 && (
      <table className="grid">
        <thead>
          <tr>
            <th className="grid-corner">Scenario</th>
            {councils.map(({ id, label, description, threshold, size }) => (
              <th key={id} title={description}>
                <span className="grid-council">{label}</span>
                <span className="muted small">
                  {threshold} of {size} to pay
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ id, title, expected, basedOn, cells }) => (
            <tr key={id}>
              <th scope="row" className="grid-scenario">
                <span className="grid-title">{title}</span>
                <span className="muted small">
                  Expected {expected}
                  {basedOn && ` · ${basedOn}`}
                </span>
              </th>
              {cells.map((cell) => (
                <td key={cell.council} className={`grid-cell ${cell.tone}`}>
                  {cell.path ? (
                    <Link href={`/runs/${cell.path}`} className="cell-link">
                      <CellContent {...cell} />
                    </Link>
                  ) : (
                    <div className="cell-link">
                      <CellContent {...cell} />
                    </div>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    )}
  </main>
);
