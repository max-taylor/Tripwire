import { getCellDetail } from "@/lib/runs";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ sweep: string; scenario: string; council: string }> };

export const GET = async (_request: Request, { params }: Params) => {
  const { sweep, scenario, council } = await params;
  const detail = await getCellDetail(sweep, scenario, council);
  return detail ? Response.json(detail) : Response.json({ error: "Unknown cell" }, { status: 404 });
};
