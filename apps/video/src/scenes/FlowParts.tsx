import type { ReactNode } from "react";

export type Point = { x: number; y: number };
export type Tone = "neutral" | "miss" | "good";

const TONE_COLOR: Record<Tone, string> = { neutral: "var(--line)", miss: "var(--miss)", good: "var(--good)" };

export const lerp = (from: Point, to: Point, t: number): Point => ({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t });

type NodeProps = { at: Point; width: number; height: number; appear: number; children: ReactNode };

/** A box on the diagram, centred on `at`, that scales in as `appear` goes from 0 to 1. */
export const FlowNode = ({ at, width, height, appear, children }: NodeProps) => (
  <div
    style={{
      position: "absolute",
      left: at.x - width / 2,
      top: at.y - height / 2,
      width,
      height,
      background: "var(--card)",
      border: "2px solid var(--line)",
      borderRadius: 24,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      opacity: appear,
      transform: `scale(${0.9 + 0.1 * appear})`,
    }}
  >
    {children}
  </div>
);

export const NodeLabel = ({ title, sub }: { title: string; sub?: string }) => (
  <>
    <div className="display" style={{ fontSize: 34 }}>
      {title}
    </div>
    {sub && (
      <div className="eyebrow" style={{ fontSize: 18 }}>
        {sub}
      </div>
    )}
  </>
);

type ChipProps = { text: string; at: Point; opacity: number; tone?: Tone; status?: string; scale?: number };

/** A call travelling through the diagram, with an optional status under it. */
export const Chip = ({ text, at, opacity, tone = "neutral", status, scale = 1 }: ChipProps) => (
  <div
    style={{
      position: "absolute",
      left: at.x,
      top: at.y,
      transform: `translate(-50%, -50%) scale(${scale})`,
      opacity,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 6,
    }}
  >
    <div
      className="mono"
      style={{
        fontSize: 24,
        whiteSpace: "nowrap",
        padding: "10px 18px",
        borderRadius: 12,
        background: "var(--panel)",
        border: `2px solid ${TONE_COLOR[tone]}`,
        boxShadow: tone === "miss" ? "var(--glow-miss)" : undefined,
      }}
    >
      {text}
    </div>
    <div className="eyebrow" style={{ fontSize: 16, minHeight: 20, color: tone === "neutral" ? "var(--muted)" : TONE_COLOR[tone] }}>
      {status}
    </div>
  </div>
);

type LineProps = { from: Point; to: Point; drawn: number; color: string; dashed?: boolean; curve?: number };

/** A line drawn from `from` towards `to` as `drawn` goes from 0 to 1, bowed by `curve` pixels. */
export const DrawnLine = ({ from, to, drawn, color, dashed, curve = 0 }: LineProps) => {
  const mid = lerp(from, to, 0.5);
  return (
    <path
      d={`M ${from.x} ${from.y} Q ${mid.x} ${mid.y - curve} ${to.x} ${to.y}`}
      pathLength={1}
      stroke={color}
      strokeWidth={4}
      strokeLinecap="round"
      fill="none"
      strokeDasharray={dashed ? "0.02 0.02" : `${drawn} 1`}
      opacity={dashed ? drawn : drawn > 0 ? 1 : 0}
    />
  );
};
