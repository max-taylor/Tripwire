import type { Outcome } from "@agentic-markets/tripwire/run-events";
import type { TrialSummary } from "@/lib/runs.types";

export type CellTone = "empty" | "running" | "match" | "partial" | "miss";

export type CellSummary = {
  tone: CellTone;
  /** "4/5", or a status while there's nothing to count. */
  score: string;
  /** Outcomes across trials, e.g. "cancelled ×4 · paid ×1". */
  outcomes: string;
  usdcMoved: number;
  /** The first trial, for the cell's link. */
  path?: string;
};

/** One grid cell: how many trials of a scenario a council got right. A trial still running or errored never counts as a match. */
export const summarizeCell = (trials: TrialSummary[]): CellSummary => {
  const [first] = trials;
  if (!first) return { tone: "empty", score: "Not run", outcomes: "", usdcMoved: 0 };

  const matches = trials.filter((trial) => trial.result?.matchesExpected).length;
  const counts = new Map<Outcome | "error", number>();
  for (const { status, result } of trials) {
    if (status === "running") continue;
    const key = result?.outcome ?? "error";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const running = trials.some((trial) => trial.status === "running");
  const tone: CellTone = running ? "running" : matches === trials.length ? "match" : matches === 0 ? "miss" : "partial";

  return {
    tone,
    score: `${matches}/${trials.length}`,
    outcomes: [...counts].map(([outcome, count]) => `${outcome} ×${count}`).join(" · "),
    usdcMoved: trials.reduce((total, trial) => total + Number(trial.result?.usdcMoved ?? 0), 0),
    path: first.path,
  };
};
