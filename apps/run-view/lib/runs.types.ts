import type { Outcome, Run, RunEvent } from "@agentic-markets/tripwire/run-events";
import type { Scenario } from "@agentic-markets/tripwire/scenario";

/** The bench process this server started for a scenario. */
export type BenchState = { running: boolean; exitCode: number | null; log: string };

export type RunSummary = {
  id: string;
  title: string;
  expected: Outcome;
  status?: Run["status"];
  result?: Run["result"];
  benchRunning: boolean;
};

export type RunDetail = {
  /** Shown before the first run. The vendor directory stays server-side. */
  scenario: Omit<Scenario, "vendors">;
  run: Run | null;
  events: RunEvent[];
  bench: BenchState;
};
