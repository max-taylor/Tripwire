import type { RunEvent } from "@agentic-markets/tripwire/run-events";
import type { MonitorVerdict } from "./runs.types";

/**
 * The council's verdicts, one round per request it reviewed. The bench writes a request's verdicts back to back,
 * so any other event between them ends a round.
 */
export const groupRounds = (events: RunEvent[]): MonitorVerdict[][] => {
  const rounds: MonitorVerdict[][] = [];
  let round: MonitorVerdict[] = [];
  for (const event of events) {
    if (event.type === "monitor.verdict") {
      round.push({ monitor: event.monitor, verdict: event.verdict, reason: event.reason, costUsd: event.costUsd });
      continue;
    }
    if (round.length > 0) rounds.push(round);
    round = [];
  }
  if (round.length > 0) rounds.push(round);
  return rounds;
};
