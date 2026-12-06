import { getRunDetail } from "@/lib/runs";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ sweep: string; scenario: string; council: string; trial: string }> };

export const GET = async (_request: Request, { params }: Params) => {
  const { sweep, scenario, council, trial } = await params;
  const detail = await getRunDetail(sweep, scenario, council, Number(trial));
  return detail ? Response.json(detail) : Response.json({ error: "Unknown run" }, { status: 404 });
};
