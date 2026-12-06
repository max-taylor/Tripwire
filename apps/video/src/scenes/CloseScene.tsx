import { AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import { getCueFrames, progress } from "./animate";
import type { SceneProps } from "./scene.types";
import { Wordmark } from "./Wordmark";

const FADE = 15;
const RISE_PX = 24;
const CLOSING = "A compromised agent can't empty your treasury.";

const CUES = ["ask", "decides", "tagline"] as const;
const FALLBACK_GAP = 2;

/** A line that fades and rises in from `start`. */
const Line = ({ start, color, children }: { start: number; color: string; children: string }) => {
  const frame = useCurrentFrame();
  const shown = progress(frame, start, FADE);
  return (
    <div className="display" style={{ fontSize: 88, color, opacity: shown, transform: `translateY(${(1 - shown) * RISE_PX}px)` }}>
      {children}
    </div>
  );
};

/** The close as text: who asks and who decides, then the closing line over the wordmark at `tagline`. */
export const CloseScene = ({ cues }: SceneProps) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const at = getCueFrames(cues, CUES, fps, FALLBACK_GAP);
  const out = progress(frame, at.tagline, FADE);

  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", gap: 24, opacity: 1 - out, transform: `translateY(${-out * RISE_PX * 2}px)` }}>
        <Line start={0} color="var(--ink-soft)">
          Bloxchain splits the roles.
        </Line>
        <Line start={at.ask} color="var(--miss)">
          The agent asks.
        </Line>
        <Line start={at.decides} color="var(--good)">
          The council decides.
        </Line>
      </AbsoluteFill>

      <Sequence from={at.tagline} layout="none">
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", gap: 72 }}>
          <Wordmark fontSize={160} />
          <div className="display" style={{ fontSize: 56, color: "var(--ink-soft)", opacity: progress(frame, at.tagline + FADE, FADE) }}>
            {CLOSING}
          </div>
        </AbsoluteFill>
      </Sequence>
    </AbsoluteFill>
  );
};
