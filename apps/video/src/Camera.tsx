import type { ReactNode } from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { HEIGHT, WIDTH } from "./timeline";

/** At frame `at`, start moving so content point (x, y) sits at the frame's centre, `scale` times its size, over `frames` (default `MOVE_FRAMES`). */
export type Shot = { at: number; scale: number; x: number; y: number; frames?: number };

/** Frames each move takes. */
const MOVE_FRAMES = 24;
const EASE = Easing.inOut(Easing.cubic);

/** Holds each shot until the next one's cue, then eases there. A cue too close to the last move waits for it to finish. */
const toKeyframes = (shots: Shot[]) => {
  const keyframes: { frame: number; shot: Shot }[] = [];
  for (const shot of [...shots].sort((a, b) => a.at - b.at)) {
    const previous = keyframes.at(-1);
    if (!previous) {
      keyframes.push({ frame: 0, shot });
      continue;
    }
    const start = Math.max(shot.at, previous.frame + 1);
    keyframes.push({ frame: start, shot: previous.shot }, { frame: start + (shot.frames ?? MOVE_FRAMES), shot });
  }
  return keyframes;
};

type Props = { shots: Shot[]; width: number; children: ReactNode };

/** Pans and zooms over content laid out at `width` px. */
export const Camera = ({ shots, width, children }: Props) => {
  const frame = useCurrentFrame();
  const keyframes = toKeyframes(shots);
  const at = (key: "scale" | "x" | "y") =>
    keyframes.length === 1
      ? keyframes[0].shot[key]
      : interpolate(frame, keyframes.map((k) => k.frame), keyframes.map((k) => k.shot[key]), {
          easing: EASE,
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
  const scale = at("scale");
  const transform = `translate(${WIDTH / 2 - at("x") * scale}px, ${HEIGHT / 2 - at("y") * scale}px) scale(${scale})`;
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      <div style={{ width, transform, transformOrigin: "0 0" }}>{children}</div>
    </div>
  );
};
