import Link from "next/link";
import type { UseCellProps } from "./cell.hook";

export const CellView = ({ title, summary, eyebrow, expected, score, members, trials, gridHref, loadError }: UseCellProps) => (
  <main className="grid-page">
    <Link href={gridHref} className="back-link">
      ← All councils
    </Link>
    <header className="cell-header">
      <div className="header-text">
        <div className="eyebrow">{eyebrow}</div>
        <h1 className="display">{title}</h1>
        {summary && <p className="summary">{summary}</p>}
        <p className="muted">Expected {expected}</p>
      </div>
      <div className={`grid-cell ${score.tone} cell-score-card`}>
        <span className="display cell-score">{score.score}</span>
        <span className="cell-outcomes">{score.outcomes || "as expected"}</span>
      </div>
    </header>
    {loadError && <p className="load-error">{loadError}</p>}
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>Trial</th>
            {members.map(({ name, model }) => (
              <th key={name}>
                {name} <span className="muted small mono">{model}</span>
              </th>
            ))}
            <th>Trace</th>
          </tr>
        </thead>
        <tbody>
          {trials.map(({ trial, href, status, isMiss, verdicts }) => (
            <tr key={trial} className={isMiss ? "row-miss" : undefined}>
              <td>
                <span className="strong">Trial {trial}</span>
                <span className="block small">{status}</span>
              </td>
              {verdicts.map(({ name, verdicts: given }) => (
                <td key={name} className="verdict-cell">
                  {given.length === 0 && <span className="muted">Not asked</span>}
                  {given.map(({ verdict, reason }, index) => (
                    <span key={index} className="verdict">
                      <span className={`verdict-chip ${verdict}`}>{verdict}</span>
                      <span>{reason}</span>
                    </span>
                  ))}
                </td>
              ))}
              <td>
                <Link href={href}>Open trace</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </main>
);
