export type SceneProps = {
  /** From the section heading, e.g. the trial path for `trace`. */
  arg?: string;
  text: string;
  /** Cue name to frame from the section's start. A cue missing from the script is undefined. */
  cues: Record<string, number>;
};
