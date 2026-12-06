import { useMemo } from "react";
import { toRunPath } from "@agentic-markets/tripwire/run-events";
import type { RunDetail } from "@/lib/runs.types";
import { usePolling } from "@/hooks/use-polling";
import { getRunPhase } from "../_lib/status";
import { toTraceTurns } from "../_lib/trace";

export type RunTarget = { sweep: string; scenario: string; council: string; trial: number };

export const useRunView = ({ sweep, scenario, council, trial }: RunTarget) => {
  const path = toRunPath(sweep, scenario, council, trial);
  const detail = usePolling<RunDetail>(`/api/runs/${path}`);

  const run = detail.data?.run ?? null;
  const trace = useMemo(
    () => toTraceTurns(detail.data?.events ?? [], run?.council.members ?? []),
    [detail.data?.events, run?.council.members],
  );

  return {
    scenario: detail.data?.scenario ?? null,
    run,
    councilLabel: detail.data?.councilLabel ?? council,
    trial,
    phase: getRunPhase(run),
    trace,
    /** The cell this trial belongs to. */
    backHref: `/runs/${sweep}/${scenario}/${council}`,
    loadError: detail.loadError,
  };
};

export type UseRunViewProps = ReturnType<typeof useRunView>;
