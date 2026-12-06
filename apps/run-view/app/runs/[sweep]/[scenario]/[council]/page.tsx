import { CellController } from "./_components/cell.controller";

type Params = { params: Promise<{ sweep: string; scenario: string; council: string }> };

const CellPage = async ({ params }: Params) => <CellController {...await params} />;

export default CellPage;
