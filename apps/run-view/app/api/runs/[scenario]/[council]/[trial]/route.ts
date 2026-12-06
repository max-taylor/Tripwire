import { getRunDetail } from "@/lib/runs";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ scenario: string; council: string; trial: string }> };

export const GET = async (_request: Request, { params }: Params) => {
  const { scenario, council, trial } = await params;
  const detail = await getRunDetail(scenario, council, Number(trial));
  return detail ? Response.json(detail) : Response.json({ error: "Unknown run" }, { status: 404 });
};
