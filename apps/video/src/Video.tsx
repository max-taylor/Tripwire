import { Audio } from "@remotion/media";
import { Series, staticFile } from "remotion";
import timelineJson from "./generated/timeline.json";
import { getScene } from "./scenes";
import { Theme } from "./Theme";
import { FPS, getSectionFrames, msToFrames, type Timeline, type TimelineSection } from "./timeline";

export const TIMELINE = timelineJson as Timeline;

export const getTotalFrames = () => Math.max(1, TIMELINE.sections.reduce((sum, section) => sum + getSectionFrames(section), 0));

/** One section: its recorded voice, and its scene with cues in frames from the section's start. */
export const SectionView = ({ section }: { section: TimelineSection }) => {
  const Scene = getScene(section.scene);
  const cues = Object.fromEntries(Object.entries(section.cues).map(([name, ms]) => [name, msToFrames(ms)]));
  return (
    <Theme>
      <Scene arg={section.arg} text={section.text} cues={cues} />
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
