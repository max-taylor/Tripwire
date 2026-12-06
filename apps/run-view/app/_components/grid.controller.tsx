"use client";

import { useGrid } from "./grid.hook";
import { GridView } from "./grid.view";

export const GridController = () => {
  const props = useGrid();
  return <GridView {...props} />;
};
