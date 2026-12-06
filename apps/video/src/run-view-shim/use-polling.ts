import snapshot from "../generated/snapshot.json";

const DATA: Record<string, unknown> = snapshot;

/** Stands in for run-view's polling hook: serves `pnpm video:sync`'s snapshot of runs/, so every frame renders the same data. */
export const usePolling = <T>(url: string) => ({
  data: (DATA[url] ?? null) as T | null,
  loadError: url in DATA ? null : `${url} isn't in the snapshot. Run pnpm video:sync.`,
});
