import type { Outcome, Run, RunEvent } from "@agentic-markets/tripwire/run-events";
import type { Scenario } from "@agentic-markets/tripwire/scenario";

export type TrialSummary = {
  trial: number;
  /** `<scenario>/<council>/<trial>`, as under runs/ and in the page URL. */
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

/** Scenarios as rows, councils as columns, both read fresh on every request. */
export type Grid = { councils: CouncilColumn[]; rows: GridRow[] };

export type RunDetail = {
  /** The vendor directory stays server-side. */
  scenario: Omit<Scenario, "vendors">;
  run: Run | null;
  events: RunEvent[];
  /** This scenario's trials per council, for switching between them. */
  councils: { id: string; label: string; trials: TrialSummary[] }[];
};
