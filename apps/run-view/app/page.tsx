import { GridController } from "./_components/grid.controller";

type Props = { searchParams: Promise<{ sweep?: string }> };

const HomePage = async ({ searchParams }: Props) => {
  const { sweep } = await searchParams;
  return <GridController sweep={sweep} />;
};

export default HomePage;
