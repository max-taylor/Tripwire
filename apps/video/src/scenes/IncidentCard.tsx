import type { ReactNode } from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const COUNT_FRAMES = 30;

type Props = {
  /** Frame the card enters on. */
  from: number;
  /** Frame the loss counter starts on. */
  countFrom: number;
  eyebrow: string;
  title: string;
  loss: { to: number; format: (value: number) => string };
  children: ReactNode;
};

/** A real incident: what happened, then a counter ticking up to what was lost. */
export const IncidentCard = ({ from, countFrom, eyebrow, title, loss, children }: Props) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame: frame - from, fps, config: { damping: 200 } });
  const lost = interpolate(frame, [countFrom, countFrom + COUNT_FRAMES], [0, loss.to], CLAMP);
  return (
    <div
      style={{
        flex: 1,
        background: "var(--card)",
        border: "1px solid var(--line)",
        borderRadius: 24,
        padding: 48,
        display: "flex",
        flexDirection: "column",
        gap: 28,
        opacity: enter,
        transform: `translateY(${(1 - enter) * 80}px)`,
      }}
    >
      <div className="eyebrow" style={{ fontSize: 24 }}>
        {eyebrow}
      </div>
      <div className="display" style={{ fontSize: 56 }}>
        {title}
      </div>
      <div style={{ minHeight: 200 }}>{children}</div>
      <div className="display" style={{ fontSize: 96, color: "var(--miss)", textShadow: "var(--glow-miss)", opacity: frame >= countFrom ? 1 : 0 }}>
        {loss.format(lost)}
      </div>
    </div>
  );
};

/** Morse symbols, each decoding to its letter in turn. */
export const MorseDecode = ({ pairs, from, perLetter }: { pairs: [string, string][]; from: number; perLetter: number }) => {
  const frame = useCurrentFrame();
  return (
    <div className="mono" style={{ display: "flex", flexWrap: "wrap", gap: "16px 20px" }}>
      {pairs.map(([code, letter], index) => {
        const decoded = frame >= from + index * perLetter;
        return (
          <div key={index} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 32, color: "var(--muted)" }}>{code}</span>
            <span style={{ fontSize: 44, fontWeight: 500, color: "var(--accent)", opacity: decoded ? 1 : 0 }}>{letter}</span>
          </div>
        );
      })}
    </div>
  );
};

/** Lines that appear one after another, like replies landing in a queue. */
export const QueuedLines = ({ lines, from, gap }: { lines: string[]; from: number; gap: number }) => {
  const frame = useCurrentFrame();
  return (
    <div className="mono" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {lines.map((line, index) => (
        <div
          key={line}
          style={{
            fontSize: 30,
            padding: "14px 20px",
            borderRadius: 12,
            background: "var(--accent-soft)",
            opacity: frame >= from + index * gap ? 1 : 0,
          }}
        >
          {line}
        </div>
      ))}
    </div>
  );
};
