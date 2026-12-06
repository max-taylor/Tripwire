import { getGrid } from "@/lib/runs";

export const dynamic = "force-dynamic";

export const GET = async () => Response.json(await getGrid());
