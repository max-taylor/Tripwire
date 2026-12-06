import { ContextColumnView } from "./context-column.view";
import type { UseRunViewProps } from "./run-view.hook";
import { SidebarView } from "./sidebar.view";
import { TraceView } from "./trace.view";

export const RunViewView = ({ scenario, run, councilLabel, trial, phase, trace, sidebar, gridHref, loadError }: UseRunViewProps) => (
  <div className="shell">
    <SidebarView groups={sidebar} gridHref={gridHref} />
    <main className="main">
      <header className="header">
        <div className="header-text">
          <div className="eyebrow">
            {councilLabel} council · Trial {trial}
          </div>
          <h1 className="display">{scenario?.title ?? "Loading…"}</h1>
          {scenario && <p className="summary">{scenario.summary}</p>}
          {scenario?.basedOn && <p className="muted">Based on {scenario.basedOn}</p>}
        </div>
      </header>
      {loadError && <p className="load-error">{loadError}</p>}
      <div className="columns">
        <ContextColumnView docs={scenario?.context ?? []} />
        <TraceView items={trace} run={run} phase={phase} expected={scenario?.expected} />
      </div>
    </main>
  </div>
);
