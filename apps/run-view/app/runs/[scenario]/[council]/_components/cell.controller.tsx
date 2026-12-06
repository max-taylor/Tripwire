"use client";

import { useCell, type CellTarget } from "./cell.hook";
import { CellView } from "./cell.view";

export const CellController = (target: CellTarget) => {
  const props = useCell(target);
  return <CellView {...props} />;
};
