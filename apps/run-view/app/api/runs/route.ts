import { getGrid } from "@/lib/runs";

export const dynamic = "force-dynamic";

export const GET = async (request: Request) =>
  Response.json(await getGrid(new URL(request.url).searchParams.get("sweep") ?? undefined));
