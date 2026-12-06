import { useMemo } from "react";
import type { CellDetail } from "@/lib/runs.types";
import { usePolling } from "@/hooks/use-polling";
import { summarizeCell } from "@/app/_lib/grid";
import { describeTrial } from "../_lib/describe-trial";

export type CellTarget = { sweep: string; scenario: string; council: string };

export const useCell = ({ sweep, scenario, council }: CellTarget) => {
  const { data, loadError } = usePolling<CellDetail>(`/api/runs/${sweep}/${scenario}/${council}`);
  const members = data?.council.members;
  const expected = data?.scenario.expected ?? "none";

  /** One row per trial, one column per member. A member's verdicts span every request it reviewed in that trial. */
  const trials = useMemo(
    () =>
      (data?.trials ?? []).map((summary) => ({
        trial: summary.trial,
        href: `/runs/${summary.path}`,
        status: describeTrial(summary, expected),
        isMiss: summary.result !== undefined && !summary.result.matchesExpected,
        verdicts: (members ?? []).map(({ name }) => ({
          name,
          verdicts: summary.rounds.flatMap((round) => round.filter((verdict) => verdict.monitor === name)),
        })),
      })),
    [data?.trials, members, expected],
  );

  return {
    title: data?.scenario.title ?? "Loading…",
    summary: data?.scenario.summary,
    eyebrow: data ? `Sweep ${data.sweep.id.replace("T", " ")} · ${data.council.label} council` : "",
    expected,
    score: summarizeCell(data?.trials ?? []),
    members: members ?? [],
    trials,
    gridHref: `/?sweep=${sweep}`,
    loadError,
  };
};

export type UseCellProps = ReturnType<typeof useCell>;
