import type { Run } from "@agentic-markets/tripwire/run-events";

export type RunPhase = "idle" | "deploying" | "running" | "done" | "error";

/** Where a run is. The bench writes run.json before it deploys, and adds the chain once deployed. */
export const getRunPhase = (run: Run | null): RunPhase => {
  if (!run) return "idle";
  if (run.status === "running") return run.chain ? "running" : "deploying";
  return run.status;
};
