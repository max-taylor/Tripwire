import { useMemo } from "react";
import { toRunPath } from "@agentic-markets/tripwire/run-events";
import type { RunDetail } from "@/lib/runs.types";
import { usePolling } from "@/hooks/use-polling";
import { describeTrial, getRunPhase } from "../_lib/status";
import { toTraceItems } from "../_lib/trace";

export type RunTarget = { sweep: string; scenario: string; council: string; trial: number };

export const useRunView = ({ sweep, scenario, council, trial }: RunTarget) => {
  const path = toRunPath(sweep, scenario, council, trial);
  const detail = usePolling<RunDetail>(`/api/runs/${path}`);

  const run = detail.data?.run ?? null;
  const councils = detail.data?.councils;
  const expected = detail.data?.scenario.expected ?? "none";

  /** This scenario's trials, grouped by council, so the sidebar can switch between them. */
  const sidebar = useMemo(
    () =>
      (councils ?? []).map((column) => ({
        label: column.label,
        trials: column.trials.map((summary) => ({
          path: summary.path,
          title: `Trial ${summary.trial}`,
          label: describeTrial(summary, expected),
          isActive: summary.path === path,
        })),
      })),
    [councils, expected, path],
  );
  const trace = useMemo(() => toTraceItems(detail.data?.events ?? []), [detail.data?.events]);

  return {
    scenario: detail.data?.scenario ?? null,
    run,
    councilLabel: councils?.find((column) => column.id === council)?.label ?? council,
    trial,
    phase: getRunPhase(run),
    trace,
    sidebar,
    gridHref: `/?sweep=${sweep}`,
    loadError: detail.loadError,
  };
};

export type UseRunViewProps = ReturnType<typeof useRunView>;
