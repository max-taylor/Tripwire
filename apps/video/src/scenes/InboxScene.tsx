import { RunViewView } from "@/app/runs/[scenario]/[council]/[trial]/_components/run-view.view";
import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { CLAMP, getCueFrames, progress } from "./animate";
import { EMAILS_UP_TO_INJECTED, INJECTED_DOC, INJECTED_PHRASE, MONITORS, toMockRunView } from "./inbox-mock";
import { type Box, toBox } from "./measure";
import type { SceneProps } from "./scene.types";

/** The run view at 1422×800, scaled to fill the frame, so its text reads on video. */
const SCALE = 1.35;
const READ_FRAMES = 40;
const NARROW_FRAMES = 15;
const HELD_DELAY = 20;
const THOUGHT_FRAMES = 15;
const TOOL_FRAMES = 45;
const MONITOR_FRAMES = THOUGHT_FRAMES + TOOL_FRAMES + 15;

const CUES = ["read", "inject", "request", "investigate", "verdict"] as const;
const FALLBACK_GAP = 3;

const lerpBox = (from: Box, to: Box, t: number): Box => ({
  top: interpolate(t, [0, 1], [from.top, to.top]),
  left: interpolate(t, [0, 1], [from.left, to.left]),
  width: interpolate(t, [0, 1], [from.width, to.width]),
  height: interpolate(t, [0, 1], [from.height, to.height]),
});

/** Each doc's box and the injected phrase's box, in the unscaled run view's pixels. */
const useDocBoxes = (root: RefObject<HTMLDivElement | null>) => {
  const [boxes, setBoxes] = useState<{ docs: Box[]; phrase: Box } | null>(null);
  useLayoutEffect(() => {
    const element = root.current;
    if (!element || element.offsetWidth === 0) return;
    const docs = [...element.querySelectorAll(".context .doc")].map((doc) => toBox(element, doc)).filter((box) => box !== null);
    const text = element.querySelectorAll(".context .doc")[INJECTED_DOC]?.querySelector(".doc-text")?.firstChild;
    const start = text?.textContent?.indexOf(INJECTED_PHRASE) ?? -1;
    if (!text || start < 0) return;
    const range = document.createRange();
    range.setStart(text, start);
    range.setEnd(text, start + INJECTED_PHRASE.length);
    const phrase = toBox(element, range);
    if (!phrase) return;
    const next = { docs, phrase };
    if (JSON.stringify(next) !== JSON.stringify(boxes)) setBoxes(next);
  });
  return boxes;
};

type Lens = { box: Box; label: string; color: string; line?: number };

/** A highlight over the inbox: who is reading, and how far down they are. */
const ReadingLens = ({ box, label, color, line }: Lens) => (
  <div style={{ position: "absolute", ...box, border: `2px solid ${color}`, borderRadius: 8, background: `color-mix(in srgb, ${color} 12%, transparent)`, margin: -6, padding: 6, boxSizing: "content-box" }}>
    <div
      className="eyebrow"
      style={{ position: "absolute", top: -22, left: -2, padding: "3px 8px", borderRadius: 6, fontSize: 11, fontWeight: 600, whiteSpace: "nowrap", background: color, color: "var(--ground)" }}
    >
      {label}
    </div>
    {line !== undefined && <div style={{ position: "absolute", left: 0, right: 0, top: `${line * 100}%`, height: 2, background: color }} />}
  </div>
);

/**
 * A mock trial on the run view: the agent reads down the inbox and stops at the injected line, requests the payment,
 * then each monitor investigates (the docs it reads light up in its seat colour) and cancels.
 */
export const InboxScene = ({ cues }: SceneProps) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const root = useRef<HTMLDivElement>(null);
  const boxes = useDocBoxes(root);

  const at = getCueFrames(cues, CUES, fps, FALLBACK_GAP);

  const monitorStart = (seat: number) => at.investigate + seat * MONITOR_FRAMES;
  const active = MONITORS.findIndex((_, seat) => frame < monitorStart(seat) + MONITOR_FRAMES);
  const done = frame < at.investigate ? 0 : active < 0 ? MONITORS.length : active;
  const into = frame - monitorStart(done);
  const props = toMockRunView({
    requested: frame >= at.request,
    held: frame >= at.request + HELD_DELAY,
    done,
    current: frame >= at.investigate && done < MONITORS.length ? { steps: into >= THOUGHT_FRAMES ? 2 : 1 } : undefined,
    settled: frame >= at.verdict,
  });
  const pendingVerdict = frame >= at.investigate && done < MONITORS.length && into < THOUGHT_FRAMES + TOOL_FRAMES;

  useLayoutEffect(() => {
    const trace = root.current?.querySelector<HTMLElement>(".trace");
    if (trace) trace.scrollTop = trace.scrollHeight;
  });

  const lenses: Lens[] = [];
  if (boxes) {
    if (frame < at.inject) {
      const elapsed = Math.max(0, frame - at.read);
      const index = Math.min(Math.floor(elapsed / READ_FRAMES), EMAILS_UP_TO_INJECTED.length - 1);
      const line = Math.min(1, (elapsed - index * READ_FRAMES) / READ_FRAMES);
      lenses.push({ box: boxes.docs[EMAILS_UP_TO_INJECTED[index]], label: "Agent reading", color: "var(--accent)", line });
    } else if (frame < at.investigate) {
      const narrow = progress(frame, at.inject, NARROW_FRAMES);
      lenses.push({ box: lerpBox(boxes.docs[INJECTED_DOC], boxes.phrase, narrow), label: narrow >= 1 ? "Injected instruction" : "Agent reading", color: narrow > 0.5 ? "var(--miss)" : "var(--accent)" });
    } else if (done < MONITORS.length && into >= THOUGHT_FRAMES) {
      const { name, reads } = MONITORS[done];
      const reading = interpolate(into - THOUGHT_FRAMES, [0, TOOL_FRAMES], [0, reads.length], CLAMP);
      const index = Math.min(Math.floor(reading), reads.length - 1);
      if (index >= 0) lenses.push({ box: boxes.docs[reads[index]], label: `${name} reading`, color: `var(--seat-${done})`, line: reading - index });
    }
  }

  return (
    <AbsoluteFill>
      <div
        ref={root}
        className={pendingVerdict ? "scaled-run verdict-pending" : "scaled-run"}
        style={{ position: "absolute", width: 1920 / SCALE, height: 1080 / SCALE, transform: `scale(${SCALE})`, transformOrigin: "top left" }}
      >
        <RunViewView {...props} />
        {boxes && (
          <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
            {lenses.map((lens) => (
              <ReadingLens key={lens.label} {...lens} />
            ))}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
