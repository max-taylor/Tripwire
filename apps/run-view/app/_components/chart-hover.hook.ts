import { useState } from "react";

type Hover = { x: number; y: number; lines: string[] };

/** Which chart point the pointer is on, in the chart's viewBox units. UI state only. */
export const useChartHover = () => {
  const [hover, setHover] = useState<Hover | null>(null);
  return { hover, showHover: (x: number, y: number, lines: string[]) => setHover({ x, y, lines }), hideHover: () => setHover(null) };
};

export type ChartHover = ReturnType<typeof useChartHover>;
