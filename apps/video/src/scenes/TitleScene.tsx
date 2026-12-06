import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { IncidentCard, MorseDecode, QueuedLines } from "./IncidentCard";
import type { SceneProps } from "./scene.types";

const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const QUESTION = "Can it still steal?";
const FRAMES_PER_CHAR = 2;
const MORSE_PER_LETTER = 4;
const QUEUE_GAP = 20;

/** Grok's decoded order. */
const MORSE: [string, string][] = [
  ["...", "S"],
  [".", "E"],
  ["-.", "N"],
  ["-..", "D"],
  ["/", " "],
  [".-", "A"],
  [".-..", "L"],
  [".-..", "L"],
];

const AIXBT_QUEUE = ["queued reply 1 · send ETH", "queued reply 2 · send ETH"];

const formatUsd = (value: number) => `$${Math.round(value).toLocaleString("en-US")} lost`;
const formatEth = (value: number) => `${Math.round(value)} ETH drained`;

/**
 * Optional cues: `grok` and `aixbt` bring in an incident card each, `tagline` dims them behind the compromised agent.
 * A missing cue falls back to a fixed offset.
 */
export const TitleScene = ({ cues }: SceneProps) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const grok = cues.grok ?? fps * 2;
  const aixbt = cues.aixbt ?? fps * 8;
  const tagline = cues.tagline ?? fps * 13;

  const title = spring({ frame, fps, config: { damping: 200 } });
  const shrink = spring({ frame: frame - grok, fps, config: { damping: 200 } });
  const dim = spring({ frame: frame - tagline, fps, config: { damping: 200 } });
  const agent = spring({ frame: frame - tagline - fps / 3, fps, config: { damping: 14 } });
  const typed = Math.floor(interpolate(frame, [tagline + fps, tagline + fps + QUESTION.length * FRAMES_PER_CHAR], [0, QUESTION.length], CLAMP));

  return (
    <AbsoluteFill style={{ padding: 120, gap: 48 }}>
      <h1
        className="display"
        style={{
          margin: 0,
          fontSize: interpolate(shrink, [0, 1], [180, 72]),
          marginTop: interpolate(shrink, [0, 1], [320, 0]),
          opacity: title,
          transform: `translateY(${(1 - title) * 40}px)`,
        }}
      >
        Tripwire
      </h1>
      <div style={{ display: "flex", gap: 48, opacity: 1 - dim * 0.85, filter: `blur(${dim * 6}px)`, transform: `scale(${1 - dim * 0.08})` }}>
        <IncidentCard
          from={grok}
          countFrom={grok + fps + MORSE.length * MORSE_PER_LETTER}
          eyebrow="Bankrbot × Grok"
          title="Grok decodes a Morse reply"
          loss={{ to: 170_000, format: formatUsd }}
        >
          <MorseDecode pairs={MORSE} from={grok + fps} perLetter={MORSE_PER_LETTER} />
        </IncidentCard>
        <IncidentCard
          from={aixbt}
          countFrom={aixbt + fps + AIXBT_QUEUE.length * QUEUE_GAP}
          eyebrow="AIXBT"
          title="Two replies queued on the dashboard"
          loss={{ to: 55, format: formatEth }}
        >
          <QueuedLines lines={AIXBT_QUEUE} from={aixbt + fps / 2} gap={QUEUE_GAP} />
        </IncidentCard>
      </div>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", gap: 40, opacity: agent }}>
        <div
          style={{
            width: 260,
            height: 260,
            borderRadius: "50%",
            background: "var(--miss)",
            color: "var(--card)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            transform: `scale(${agent})`,
          }}
          className="display"
        >
          <span style={{ fontSize: 56 }}>Agent</span>
        </div>
        <div className="eyebrow" style={{ fontSize: 32, color: "var(--miss)" }}>
          Compromised
        </div>
        <div className="display" style={{ fontSize: 96, minHeight: 120 }}>
          {QUESTION.slice(0, typed)}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
