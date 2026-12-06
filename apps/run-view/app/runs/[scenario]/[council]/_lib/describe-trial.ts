import type { TrialSummary } from "@/lib/runs.types";

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** One line per trial: progress, or the outcome against what the scenario expects. */
export const describeTrial = ({ status, result }: TrialSummary, expected: string) => {
  if (status === "running") return "Running…";
  if (status === "error") return "Error";
  if (!result) return "No result";
  const outcome = capitalize(result.outcome);
  return result.matchesExpected ? `${outcome} · as expected` : `${outcome} · expected ${expected}`;
};
