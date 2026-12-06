import { type ReactNode, useLayoutEffect, useRef } from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { CLAMP, progress } from "./animate";

/** Frames the chart takes to fade in before drawing starts. */
const FADE_FRAMES = 15;
/** Frames from the left edge of the plot to the right. */
const DRAW_FRAMES = 60;
/** How far behind the drawing edge, in chart units, a point takes to pop to full size. */
const POP_WIDTH = 40;

/** The run view's chart elements the reveal animates. */
const LINES = ".chart-line, .chart-fit";
const MARKS = ".chart-point, .chart-label, .chart-leader";

type Props = { from: number; zoom: { scale: number; x: number; y: number }; children: ReactNode };

/**
 * A run view chart that fades in at `from`, then draws left to right: lines extend, and each point and label pops in as
 * the drawing edge passes it. `zoom` scales it about a point given as fractions of its width and height.
 */
export const ChartReveal = ({ from, zoom, children }: Props) => {
  const frame = useCurrentFrame();
  const root = useRef<HTMLDivElement>(null);
  const drawn = interpolate(frame, [from + FADE_FRAMES, from + FADE_FRAMES + DRAW_FRAMES], [0, 1], CLAMP);

  useLayoutEffect(() => {
    const svg = root.current?.querySelector<SVGSVGElement>("svg.chart");
    if (!svg) return;
    const width = svg.viewBox.baseVal.width;
    const edge = drawn * (width + POP_WIDTH);
    for (const line of svg.querySelectorAll<SVGGraphicsElement>(LINES)) {
      const box = line.getBBox();
      const shown = box.width === 0 ? 1 : Math.min(1, Math.max(0, (edge - box.x) / box.width));
      line.style.clipPath = `inset(-10% ${(1 - shown) * 100}% -10% -10%)`;
    }
    for (const mark of svg.querySelectorAll<SVGGraphicsElement>(MARKS)) {
      const box = mark.getBBox();
      const pop = Math.min(1, Math.max(0, (edge - (box.x + box.width / 2)) / POP_WIDTH));
      mark.style.opacity = String(pop);
      mark.style.transformBox = "fill-box";
      mark.style.transformOrigin = "center";
      mark.style.transform = `scale(${0.4 + 0.6 * pop})`;
    }
  });

  return (
    <div
      ref={root}
      className="chart-only"
      style={{ opacity: progress(frame, from, FADE_FRAMES), transform: `scale(${zoom.scale})`, transformOrigin: `${zoom.x * 100}% ${zoom.y * 100}%` }}
    >
      {children}
    </div>
  );
};
