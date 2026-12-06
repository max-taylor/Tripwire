import { useMemo } from "react";
import type { Grid } from "@/lib/runs.types";
import { usePolling } from "@/hooks/use-polling";
import { summarizeCell } from "../_lib/grid";

export const useGrid = () => {
  const { data, loadError } = usePolling<Grid>("/api/runs");

  const rows = useMemo(
    () =>
      (data?.rows ?? []).map((row) => ({
        ...row,
        cells: (data?.councils ?? []).map((column) => ({ council: column.id, ...summarizeCell(row.trials[column.id] ?? []) })),
      })),
    [data],
  );

  return { councils: data?.councils ?? [], rows, isLoading: data === null, loadError };
};

export type UseGridProps = ReturnType<typeof useGrid>;
