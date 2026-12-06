import { useRouter } from "next/navigation";
import { useCallback, useMemo } from "react";
import type { Grid } from "@/lib/runs.types";
import { usePolling } from "@/hooks/use-polling";
import { summarizeCell } from "../_lib/grid";

/** No sweep in the URL shows the newest, so a bench run just started appears on its own. */
export type GridTarget = { sweep?: string };

export const useGrid = ({ sweep }: GridTarget) => {
  const router = useRouter();
  const { data, loadError } = usePolling<Grid>(sweep ? `/api/runs?sweep=${encodeURIComponent(sweep)}` : "/api/runs");

  const rows = useMemo(
    () =>
      (data?.rows ?? []).map((row) => ({
        ...row,
        cells: (data?.councils ?? []).map((column) => ({ council: column.id, ...summarizeCell(row.trials[column.id] ?? []) })),
      })),
    [data],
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
    selectedSweep: data?.sweep?.id ?? "",
    handleSweepChange,
    councils: data?.councils ?? [],
    rows,
    isLoading: data === null,
    loadError,
  };
};

export type UseGridProps = ReturnType<typeof useGrid>;
