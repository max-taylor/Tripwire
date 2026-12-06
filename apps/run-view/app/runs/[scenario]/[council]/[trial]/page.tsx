import { RunViewController } from "./_components/run-view.controller";

type Params = { params: Promise<{ scenario: string; council: string; trial: string }> };

const RunPage = async ({ params }: Params) => {
  const { scenario, council, trial } = await params;
  return <RunViewController scenario={scenario} council={council} trial={Number(trial)} />;
};

export default RunPage;
