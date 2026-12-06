"use client";

import { useGrid, type GridTarget } from "./grid.hook";
import { GridView } from "./grid.view";

export const GridController = (target: GridTarget) => {
  const props = useGrid(target);
  return <GridView {...props} />;
};
