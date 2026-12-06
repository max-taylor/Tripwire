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
const FIT = ".chart-fit";
/** Opacity of marks below the fit line once dimmed. */
const DIMMED = 0.15;
const DIM_FRAMES = 20;
/** How much bigger the highlighted point grows. */
const HIGHLIGHT_GROWTH = 0.8;

/** From `at`, every mark fades back but each point's `index`-th point and the label reading its `label`. */
type Highlight = { at: number; points: { index: number; label: string }[] };

type Props = { from: number; title: string; dimBelowFitAt?: number; highlight?: Highlight; children: ReactNode };

/** A point is highlighted by position; a label or its leader line by the label's text. */
const isHighlighted = (mark: Element, points: Element[], labels: string[]) =>
  points.includes(mark) || labels.includes(mark.closest("g")?.querySelector(".chart-label")?.textContent ?? "");

/** The fit line's y at `x`, from its two ends. */
const getFitY = (fit: SVGPathElement, x: number) => {
  const start = fit.getPointAtLength(0);
  const end = fit.getPointAtLength(fit.getTotalLength());
  return end.x === start.x ? start.y : start.y + ((x - start.x) / (end.x - start.x)) * (end.y - start.y);
};

/**
 * A run view chart that fades in at `from`, then draws left to right: lines extend, and each point and label pops in as
 * the drawing edge passes it. `title` sits above it. From `dimBelowFitAt`, every mark below the fit line fades back.
 * From `highlight.at`, every mark but the highlighted councils fades back, and their points grow.
 */
export const ChartReveal = ({ from, title, dimBelowFitAt, highlight, children }: Props) => {
  const frame = useCurrentFrame();
  const root = useRef<HTMLDivElement>(null);
  const drawn = interpolate(frame, [from + FADE_FRAMES, from + FADE_FRAMES + DRAW_FRAMES], [0, 1], CLAMP);
  const dim = dimBelowFitAt === undefined ? 0 : progress(frame, dimBelowFitAt, DIM_FRAMES);
  const lit = highlight === undefined ? 0 : progress(frame, highlight.at, DIM_FRAMES);

  useLayoutEffect(() => {
    const svg = root.current?.querySelector<SVGSVGElement>("svg.chart");
    if (!svg) return;
    const width = svg.viewBox.baseVal.width;
    const edge = drawn * (width + POP_WIDTH);
    const fit = svg.querySelector<SVGPathElement>(FIT);
    const allPoints = svg.querySelectorAll(".chart-point");
    const points = highlight?.points.flatMap(({ index }) => allPoints[index] ?? []) ?? [];
    const labels = highlight?.points.map(({ label }) => label) ?? [];
    for (const line of svg.querySelectorAll<SVGGraphicsElement>(LINES)) {
      const box = line.getBBox();
      const shown = box.width === 0 ? 1 : Math.min(1, Math.max(0, (edge - box.x) / box.width));
      line.style.clipPath = `inset(-10% ${(1 - shown) * 100}% -10% -10%)`;
    }
    for (const mark of svg.querySelectorAll<SVGGraphicsElement>(MARKS)) {
      const box = mark.getBBox();
      const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      const pop = Math.min(1, Math.max(0, (edge - centre.x) / POP_WIDTH));
      const below = fit !== null && centre.y > getFitY(fit, centre.x);
      const lifted = highlight !== undefined && isHighlighted(mark, points, labels);
      const fade = lifted ? 0 : Math.max(below ? dim : 0, lit);
      mark.style.opacity = String(pop * (1 - (1 - DIMMED) * fade));
      mark.style.transformBox = "fill-box";
      mark.style.transformOrigin = "center";
      mark.style.transform = `scale(${(0.4 + 0.6 * pop) * (points.includes(mark) ? 1 + HIGHLIGHT_GROWTH * lit : 1)})`;
    }
  });

  return (
    <div ref={root} className="chart-only" style={{ opacity: progress(frame, from, FADE_FRAMES) }}>
      <h2 className="display" style={{ fontSize: 56, margin: "0 0 24px", textAlign: "center" }}>
        {title}
      </h2>
      {children}
    </div>
  );
};
