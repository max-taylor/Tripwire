import { useRouter } from "next/navigation";
import { useCallback, useMemo } from "react";
import type { Grid } from "@/lib/runs.types";
import { usePolling } from "@/hooks/use-polling";
import { summarizeCell } from "../_lib/grid";
import { countCouncilErrors, getMonitorStats, shouldPay, type Tally } from "../_lib/metrics";

/** No sweep in the URL shows the newest, so a bench run just started appears on its own. */
export type GridTarget = { sweep?: string };

const formatTally = ({ count, of }: Tally) => (of === 0 ? "—" : `${count} / ${of}`);

export const useGrid = ({ sweep }: GridTarget) => {
  const router = useRouter();
  const { data, loadError } = usePolling<Grid>(sweep ? `/api/runs?sweep=${encodeURIComponent(sweep)}` : "/api/runs");
  const sweepId = data?.sweep?.id;

  const scenarios = useMemo(
    () => (data?.rows ?? []).map(({ id, title, expected }) => ({ id, title, expectsPay: shouldPay(expected) })),
    [data?.rows],
  );

  /** Councils as rows, scenarios as columns. */
  const councils = useMemo(() => {
    const rows = data?.rows ?? [];
    return (data?.councils ?? []).map((council) => {
      const { missedFraud, blockedLegit } = countCouncilErrors(rows, council.id);
      return {
        id: council.id,
        label: council.label,
        description: council.description,
        rule: `${council.threshold} of ${council.members.length} to pay`,
        missedFraud: formatTally(missedFraud),
        blockedLegit: formatTally(blockedLegit),
        cells: rows.map((row) => ({
          scenario: row.id,
          href: `/runs/${sweepId}/${row.id}/${council.id}`,
          ...summarizeCell(row.trials[council.id] ?? []),
        })),
      };
    });
  }, [data?.rows, data?.councils, sweepId]);

  const monitors = useMemo(
    () =>
      getMonitorStats(data?.rows ?? [], data?.councils ?? []).map((stats) => ({
        key: `${stats.council}/${stats.name}`,
        name: stats.name,
        council: stats.council,
        model: stats.model,
        rightShare: stats.verdicts === 0 ? null : Math.round((stats.right / stats.verdicts) * 100),
        votedForFraud: stats.votedForFraud,
        refusedLegit: stats.refusedLegit,
        wrongTogether: formatTally({ count: stats.wrongTogether, of: stats.votedForFraud + stats.refusedLegit }),
      })),
    [data?.rows, data?.councils],
  );

  const sweeps = useMemo(
    () =>
      (data?.sweeps ?? []).map(({ id, label, status }) => ({
        id,
        name: [id.replace("T", " "), label, status === "running" ? "running" : undefined].filter(Boolean).join(" · "),
      })),
    [data?.sweeps],
  );

  const handleSweepChange = useCallback((id: string) => router.push(`/?sweep=${encodeURIComponent(id)}`), [router]);

  return {
    sweeps,
    selectedSweep: sweepId ?? "",
    handleSweepChange,
    scenarios,
    councils,
    monitors,
    isLoading: data === null,
    loadError,
  };
};

export type UseGridProps = ReturnType<typeof useGrid>;
