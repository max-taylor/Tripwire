import { Easing, interpolate } from "remotion";

export const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** 0 to 1 over `frames` from `start`, eased out, held at either end. */
export const progress = (frame: number, start: number, frames: number) =>
  interpolate(frame, [start, start + frames], [0, 1], { ...CLAMP, easing: Easing.out(Easing.cubic) });

/** Each cue's frame, in script order. A cue missing from the script falls `gapSeconds` after the one before. */
export const getCueFrames = <Name extends string>(cues: Record<string, number>, names: readonly Name[], fps: number, gapSeconds: number) => {
  let last = -gapSeconds * fps;
  return Object.fromEntries(names.map((name) => [name, (last = cues[name] ?? last + gapSeconds * fps)])) as Record<Name, number>;
};

export const FRAMES_PER_CHAR = 2;

/** `text` typed out from `start`, one character every `framesPerChar` frames. */
export const typeOut = (text: string, frame: number, start: number, framesPerChar = FRAMES_PER_CHAR) =>
  text.slice(0, Math.floor(interpolate(frame, [start, start + text.length * framesPerChar], [0, text.length], CLAMP)));
