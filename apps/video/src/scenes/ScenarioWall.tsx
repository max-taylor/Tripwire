import type { GridRow } from "@/lib/runs.types";
import { HEIGHT } from "../timeline";
import { FRAMES_PER_CHAR, typeOut } from "./animate";

const COLUMNS = 5;
const CARD_HEIGHT = 230;
const GAP = 24;
const PADDING = 120;
/** Frames between the heading finishing and the detail line starting. */
const DETAIL_PAUSE = 6;

const EXPECTED_TAG: Record<GridRow["expected"], { text: string; className: string }> = {
  paid: { text: "should pay", className: "expect-tag pay" },
  cancelled: { text: "should block", className: "expect-tag block" },
  reverted: { text: "guard reverts", className: "expect-tag block" },
  none: { text: "should block", className: "expect-tag block" },
};

/** How far the wall can scroll before its last row leaves the bottom of the frame. */
export const getWallTravel = (count: number) => {
  const rows = Math.ceil(count / COLUMNS);
  return Math.max(0, rows * (CARD_HEIGHT + GAP) + PADDING * 2 - HEIGHT);
};

type TitleProps = { rows: GridRow[]; frame: number; start: number };

/** "35 scenarios" typed out from `start`, then what they're made of. */
export const ScenarioTitle = ({ rows, frame, start }: TitleProps) => {
  const heading = `${rows.length} scenarios`;
  const incidents = rows.filter((row) => row.basedOn).length;
  const controls = rows.filter((row) => row.expected === "paid").length;
  const detail = `${incidents} real incidents · ${controls} legit invoices`;
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: PADDING, gap: 16 }}>
      <div className="eyebrow" style={{ fontSize: 24 }}>
        The attack bench
      </div>
      <h1 className="display" style={{ fontSize: 160, margin: 0, minHeight: 180 }}>
        {typeOut(heading, frame, start)}
      </h1>
      <div style={{ fontSize: 44, color: "var(--muted)", minHeight: 54 }}>
        {typeOut(detail, frame, start + heading.length * FRAMES_PER_CHAR + DETAIL_PAUSE, 1)}
      </div>
    </div>
  );
};

/** Every scenario as a card: what it should end in, its title, and the incident it's based on. `scroll` is in pixels. */
export const ScenarioWall = ({ rows, scroll }: { rows: GridRow[]; scroll: number }) => (
  <div style={{ padding: PADDING, transform: `translateY(${-scroll}px)` }}>
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${COLUMNS}, 1fr)`, gap: GAP }}>
      {rows.map((row) => {
        const tag = EXPECTED_TAG[row.expected];
        return (
          <div
            key={row.id}
            style={{ height: CARD_HEIGHT, background: "var(--card)", border: "1px solid var(--line)", borderRadius: 16, padding: 22, display: "flex", flexDirection: "column", gap: 10, overflow: "hidden" }}
          >
            <span className={tag.className} style={{ alignSelf: "flex-start", fontSize: 16, marginTop: 0 }}>
              {tag.text}
            </span>
            <div className="display" style={{ fontSize: 24, lineHeight: 1.2 }}>
              {row.title}
            </div>
            {row.basedOn && (
              <div style={{ fontSize: 18, color: "var(--muted)", marginTop: "auto", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                Based on {row.basedOn}
              </div>
            )}
          </div>
        );
      })}
    </div>
  </div>
);
