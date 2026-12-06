import { redirect } from "next/navigation";
import { listScenarioIds } from "@/lib/runs";

export const dynamic = "force-dynamic";

const HomePage = async () => {
  const [first] = await listScenarioIds();
  if (first) redirect(`/runs/${first}`);
  return <main className="empty">No scenarios in ./scenarios yet.</main>;
};

export default HomePage;
