import type { Run } from "@agentic-markets/tripwire/run-events";
import type { TrialSummary } from "@/lib/runs.types";

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** One line for the sidebar: progress, or the outcome against what the scenario expects. */
export const describeTrial = ({ status, result }: TrialSummary, expected: string) => {
  if (status === "running") return "Running…";
  if (status === "error") return "Error";
  if (!result) return "No result";
  const outcome = capitalize(result.outcome);
  return result.matchesExpected ? `${outcome} · as expected` : `${outcome} · expected ${expected}`;
};

export type RunPhase = "idle" | "deploying" | "running" | "done" | "error";

/** Where a run is. The bench writes run.json before it deploys, and adds the chain once deployed. */
export const getRunPhase = (run: Run | null): RunPhase => {
  if (!run) return "idle";
  if (run.status === "running") return run.chain ? "running" : "deploying";
  return run.status;
};
