import type { MonitorDecision, Outcome, Run, RunEvent, Verdict } from "@agentic-markets/tripwire/run-events";
import type { Scenario } from "@agentic-markets/tripwire/scenario";

export type TrialSummary = {
  trial: number;
  /** `<scenario>/<council>/<trial>`, as under runs/ and in the page URL. */
  path: string;
  status: Run["status"];
  result?: Run["result"];
  /** The council's verdicts, one round per request it reviewed. A reverted request gets no round. */
  rounds: MonitorVerdict[][];
};

/** `costUsd` is unset for rules monitors and for runs from before cost was recorded. */
export type MonitorVerdict = { monitor: string } & Verdict & Pick<MonitorDecision, "costUsd">;

/** `model` is "rules" for a rules monitor. */
export type CouncilMember = { name: string; model: string };

export type CouncilColumn = { id: string; label: string; description: string; threshold: number; members: CouncilMember[] };

export type GridRow = {
  id: string;
  title: string;
  expected: Outcome;
  basedOn?: string;
  /** Keyed by council id. A council not yet run has no trials. */
  trials: Record<string, TrialSummary[]>;
};

/** Scenarios as rows, councils as columns, read fresh on every request. */
export type Grid = { councils: CouncilColumn[]; rows: GridRow[] };

/** One council against one scenario: every trial, with each member's verdicts. */
export type CellDetail = {
  scenario: Omit<Scenario, "vendors">;
  council: CouncilColumn;
  trials: TrialSummary[];
};

export type RunDetail = {
  /** The vendor directory stays server-side. */
  scenario: Omit<Scenario, "vendors">;
  run: Run | null;
  events: RunEvent[];
  councilLabel: string;
};
