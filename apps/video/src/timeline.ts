/** Shared by the sync script (Node) and the video (browser), so no Remotion imports here. */
export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;

export type TimelineSection = {
  /** Matches `public/audio/<id>.*` and `transcripts/<id>.json`. */
  id: string;
  scene: string;
  /** What the scene shows, e.g. a trial path for `trace`. */
  arg?: string;
  /** The script text, without cue markers. */
  text: string;
  /** Served path under public/, or null before the section is recorded. */
  audio: string | null;
  durationMs: number;
  /** Cue name to ms from the section's start. Estimated from word position until the section is recorded. */
  cues: Record<string, number>;
};

export type Timeline = { sections: TimelineSection[] };

export const msToFrames = (ms: number) => Math.round((ms / 1000) * FPS);

/** At least one frame, so an empty section still renders. */
export const getSectionFrames = (section: TimelineSection) => Math.max(1, msToFrames(section.durationMs));
