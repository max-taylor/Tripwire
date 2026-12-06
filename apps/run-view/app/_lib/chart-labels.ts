export type LabelPoint = { id: string; x: number; y: number; text: string };

export type PlacedLabel = LabelPoint & {
  labelX: number;
  labelY: number;
  anchor: "start" | "middle" | "end";
  /** Where a line back to the point ends, at the label's near edge. Null when the label sits beside its point. */
  leaderTo: { x: number; y: number } | null;
};

type Box = { left: number; right: number; top: number; bottom: number };
type Candidate = { dx: number; dy: number; anchor: PlacedLabel["anchor"]; hasLeader: boolean };

/** Sized for the 11px monospace `.chart-label`. */
const CHAR_WIDTH = 6.6;
const ASCENT = 9;
const DESCENT = 3;
const PADDING = 2;
const POINT_RADIUS = 6;

/** Spots to try around a point, nearest first. The far ones get a leader line. */
const CANDIDATES: Candidate[] = [
  { dx: 9, dy: 4, anchor: "start", hasLeader: false },
  { dx: -9, dy: 4, anchor: "end", hasLeader: false },
  { dx: 0, dy: -10, anchor: "middle", hasLeader: false },
  { dx: 0, dy: 18, anchor: "middle", hasLeader: false },
  { dx: 0, dy: -28, anchor: "middle", hasLeader: true },
  { dx: 0, dy: 36, anchor: "middle", hasLeader: true },
  { dx: 24, dy: -18, anchor: "start", hasLeader: true },
  { dx: -24, dy: -18, anchor: "end", hasLeader: true },
  { dx: 24, dy: 26, anchor: "start", hasLeader: true },
  { dx: -24, dy: 26, anchor: "end", hasLeader: true },
];

const getTextBox = (x: number, y: number, text: string, anchor: PlacedLabel["anchor"]): Box => {
  const width = text.length * CHAR_WIDTH;
  const left = anchor === "start" ? x : anchor === "end" ? x - width : x - width / 2;
  return { left: left - PADDING, right: left + width + PADDING, top: y - ASCENT - PADDING, bottom: y + DESCENT + PADDING };
};

const overlaps = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const isInside = (box: Box, bounds: Box) => box.left >= bounds.left && box.right <= bounds.right && box.top >= bounds.top && box.bottom <= bounds.bottom;

/**
 * Places each label at the first spot around its point that stays in bounds and clear of every
 * point and every label placed before it. Labels come in priority order; one with no clear spot is left out.
 */
export const placeLabels = (labels: LabelPoint[], points: { x: number; y: number }[], bounds: Box): PlacedLabel[] => {
  const taken: Box[] = points.map(({ x, y }) => ({ left: x - POINT_RADIUS, right: x + POINT_RADIUS, top: y - POINT_RADIUS, bottom: y + POINT_RADIUS }));
  return labels.flatMap((label) => {
    for (const { dx, dy, anchor, hasLeader } of CANDIDATES) {
      const box = getTextBox(label.x + dx, label.y + dy, label.text, anchor);
      if (!isInside(box, bounds) || taken.some((other) => overlaps(box, other))) continue;
      taken.push(box);
      const leaderX = anchor === "start" ? box.left : anchor === "end" ? box.right : label.x + dx;
      const leaderY = dy < 0 ? box.bottom : box.top;
      return [{ ...label, labelX: label.x + dx, labelY: label.y + dy, anchor, leaderTo: hasLeader ? { x: leaderX, y: leaderY } : null }];
    }
    return [];
  });
};
