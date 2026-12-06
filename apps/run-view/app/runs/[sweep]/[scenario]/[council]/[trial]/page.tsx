import { RunViewController } from "./_components/run-view.controller";

type Params = { params: Promise<{ sweep: string; scenario: string; council: string; trial: string }> };

const RunPage = async ({ params }: Params) => {
  const { sweep, scenario, council, trial } = await params;
  return <RunViewController sweep={sweep} scenario={scenario} council={council} trial={Number(trial)} />;
};

export default RunPage;
