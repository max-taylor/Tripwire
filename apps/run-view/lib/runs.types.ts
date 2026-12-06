import type { Outcome, Run, RunEvent, Sweep } from "@agentic-markets/tripwire/run-events";
import type { Scenario } from "@agentic-markets/tripwire/scenario";

export type TrialSummary = {
  trial: number;
  /** `<sweep>/<scenario>/<council>/<trial>`, as under runs/ and in the page URL. */
  path: string;
  status: Run["status"];
  result?: Run["result"];
};

export type CouncilColumn = { id: string; label: string; description: string; threshold: number; size: number };

export type GridRow = {
  id: string;
  title: string;
  expected: Outcome;
  basedOn?: string;
  /** Keyed by council id. A council not yet run has no trials. */
  trials: Record<string, TrialSummary[]>;
};

/** One sweep's scenarios as rows, councils as columns, read fresh on every request. `sweep` is null before the first bench run. */
export type Grid = { sweeps: Sweep[]; sweep: Sweep | null; councils: CouncilColumn[]; rows: GridRow[] };

export type RunDetail = {
  sweep: Sweep;
  /** The vendor directory stays server-side. */
  scenario: Omit<Scenario, "vendors">;
  run: Run | null;
  events: RunEvent[];
  /** This scenario's trials per council, for switching between them. */
  councils: { id: string; label: string; trials: TrialSummary[] }[];
};
