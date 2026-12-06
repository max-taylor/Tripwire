"use client";

import { useRunView, type RunTarget } from "./run-view.hook";
import { RunViewView } from "./run-view.view";

export const RunViewController = (target: RunTarget) => {
  const props = useRunView(target);
  return <RunViewView {...props} />;
};
