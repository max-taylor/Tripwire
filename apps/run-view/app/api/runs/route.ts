import { getGrid } from "@/lib/runs";
import type { Grid } from "@/lib/runs.types";

export const dynamic = "force-dynamic";

/** The grid reads every trial on disk. A deploy serves a fixed snapshot, so it is read once per server; dev reads it live. */
const IS_LIVE = process.env.NODE_ENV === "development";
let snapshot: Promise<Grid> | null = null;

const loadGrid = () => {
  if (IS_LIVE) return getGrid();
  snapshot ??= getGrid().catch((error: unknown) => {
    snapshot = null;
    throw error;
  });
  return snapshot;
};

export const GET = async () => Response.json(await loadGrid());
