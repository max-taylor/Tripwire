import { Audio } from "@remotion/media";
import { AbsoluteFill, interpolate, Series, staticFile, useCurrentFrame } from "remotion";
import timelineJson from "./generated/timeline.json";
import { getScene } from "./scenes";
import { Theme } from "./Theme";
import { FPS, getSectionFrames, msToFrames, type Timeline, type TimelineSection } from "./timeline";

/** Through unknown: TypeScript types each section's cues from the JSON, and differing cue names don't overlap with Record<string, number>. */
export const TIMELINE = timelineJson as unknown as Timeline;

export const getTotalFrames = () => Math.max(1, TIMELINE.sections.reduce((sum, section) => sum + getSectionFrames(section), 0));

/** Frames each section fades in from, and out to, the background. */
const SECTION_FADE = 12;

/** One section: its recorded voice, and its scene with cues in frames from the section's start, faded at both ends. */
export const SectionView = ({ section }: { section: TimelineSection }) => {
  const Scene = getScene(section.scene);
  const cues = Object.fromEntries(Object.entries(section.cues).map(([name, ms]) => [name, msToFrames(ms)]));
  const frames = getSectionFrames(section);
  const opacity = interpolate(useCurrentFrame(), [0, SECTION_FADE, frames - SECTION_FADE, frames], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <Theme>
      <AbsoluteFill style={{ opacity }}>
        <Scene arg={section.arg} text={section.text} cues={cues} />
      </AbsoluteFill>
      {section.audio && <Audio src={staticFile(section.audio)} />}
    </Theme>
  );
};

/** Every section in script order, each as long as its audio. */
export const Video = () => (
  <Series>
    {TIMELINE.sections.map((section) => (
      <Series.Sequence key={section.id} name={section.id} durationInFrames={getSectionFrames(section)} premountFor={FPS}>
        <SectionView section={section} />
      </Series.Sequence>
    ))}
  </Series>
);
