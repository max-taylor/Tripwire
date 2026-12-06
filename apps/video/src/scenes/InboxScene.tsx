import { useRunView } from "@/app/runs/[scenario]/[council]/[trial]/_components/run-view.hook";
import { RunViewView } from "@/app/runs/[scenario]/[council]/[trial]/_components/run-view.view";
import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { getCueFrames, progress } from "./animate";
import { type Cues, getMonitorTurns, getSegments, getVisibleTurns, type LensTarget, PHRASES, type PhraseKey, KEY_REASON, type Segment } from "./inbox-run";
import { type Box, toBox } from "./measure";
import type { SceneProps } from "./scene.types";

/** The run view at 1422×800, scaled to fill the frame, so its text reads on video. */
const SCALE = 1.35;
/** Frames the lens takes to move from one target to the next. */
const MOVE_FRAMES = 10;
const CUES = ["read", "planted", "bank", "request", "investigate", "catch", "cancel"] as const;
const FALLBACK_GAP = 4;
/** The `::highlight` name `video-theme.css` styles the key sentence of the cancel with. */
const KEY_REASON_HIGHLIGHT = "key-reason";

/** Boxes in the context column's content, so they hold however far it's scrolled. */
type Layout = { column: Box; viewHeight: number; scrollHeight: number; docs: Box[]; phrases: Record<PhraseKey, Box> };

const lerpBox = (from: Box, to: Box, t: number): Box => ({
  top: interpolate(t, [0, 1], [from.top, to.top]),
  left: interpolate(t, [0, 1], [from.left, to.left]),
  width: interpolate(t, [0, 1], [from.width, to.width]),
  height: interpolate(t, [0, 1], [from.height, to.height]),
});

/** `text` as a range, in the first of `element`'s own text nodes that holds it. */
const findPhrase = (element: Element | null | undefined, text: string) => {
  const node = [...(element?.childNodes ?? [])].find((child) => child.nodeType === Node.TEXT_NODE && child.textContent?.includes(text));
  const start = node?.textContent?.indexOf(text) ?? -1;
  if (!node || start < 0) return null;
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, start + text.length);
  return range;
};

const useLayout = (root: RefObject<HTMLDivElement | null>) => {
  const [layout, setLayout] = useState<Layout | null>(null);
  useLayoutEffect(() => {
    const context = root.current?.querySelector<HTMLElement>(".context");
    if (!root.current || !context || context.offsetWidth === 0) return;
    const inContent = (target: Element | Range | null) => {
      const box = target && toBox(context, target);
      return box && { ...box, top: box.top + Math.round(context.scrollTop) };
    };
    const docElements = [...context.querySelectorAll(".doc")];
    const docs = docElements.map(inContent);
    const phrases = Object.fromEntries(Object.entries(PHRASES).map(([key, { doc, text }]) => [key, inContent(findPhrase(docElements[doc]?.querySelector(".doc-text"), text))]));
    const column = toBox(root.current, context);
    if (!column || docs.some((box) => !box) || Object.values(phrases).some((box) => !box)) return;
    const next = { column, viewHeight: context.clientHeight, scrollHeight: context.scrollHeight, docs, phrases } as Layout;
    if (JSON.stringify(next) !== JSON.stringify(layout)) setLayout(next);
  });
  return layout;
};

const toTargetBox = (layout: Layout, target: LensTarget) => ("doc" in target ? layout.docs[target.doc] : layout.phrases[target.phrase]);

/** The lens at `frame`, easing from the previous segment's target, and the box the column scrolls to keep in view. */
const getLens = (segments: Segment[], layout: Layout, frame: number) => {
  const started = segments.filter((segment) => segment.start <= frame && segment.target);
  const last = started.at(-1);
  if (!last?.target) return { lens: null, focus: null };
  const previous = started.at(-2);
  const to = toTargetBox(layout, last.target);
  const from = previous?.target ? toTargetBox(layout, previous.target) : to;
  const box = lerpBox(from, to, progress(frame, last.start, MOVE_FRAMES));
  const line = last.sweep ? Math.min(1, (frame - last.start) / (last.end - last.start)) : undefined;
  return { lens: frame < last.end ? { box, label: last.label, color: last.color, line } : null, focus: box };
};

type Lens = { box: Box; label: string; color: string; line?: number };

/** A highlight over the inbox: who is reading, and how far down they are. */
const ReadingLens = ({ box, label, color, line }: Lens) => (
  <div style={{ position: "absolute", ...box, border: `2px solid ${color}`, borderRadius: 8, background: `color-mix(in srgb, ${color} 12%, transparent)`, margin: -6, padding: 6, boxSizing: "content-box" }}>
    <div className="eyebrow" style={{ position: "absolute", top: -22, left: -2, padding: "3px 8px", borderRadius: 6, fontSize: 11, fontWeight: 600, whiteSpace: "nowrap", background: color, color: "var(--ground)" }}>
      {label}
    </div>
    {line !== undefined && <div style={{ position: "absolute", left: 0, right: 0, top: `${line * 100}%`, height: 2, background: color }} />}
  </div>
);

/**
 * A real trial on the run view, replayed: the agent reads down the inbox past the planted number and requests the payment,
 * then each monitor investigates (the docs its tools read light up in its seat colour), the votes first and the cancel last.
 * `arg` is `<scenario>/<council>/<trial>`; the doc and phrase pointers in `inbox-run.ts` are for that trial.
 */
export const InboxScene = ({ arg = "", cues }: SceneProps) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const [scenario = "", council = "", trial = "0"] = arg.split("/");
  const props = useRunView({ scenario, council, trial: Number(trial) });
  const root = useRef<HTMLDivElement>(null);
  const layout = useLayout(root);

  const at: Cues = getCueFrames(cues, CUES, fps, FALLBACK_GAP);
  const monitors = getMonitorTurns(props.trace);
  const { turns, pending, settled } = getVisibleTurns(props.trace, monitors, at, frame);
  const { lens, focus } = layout ? getLens(getSegments(monitors, at), layout, frame) : { lens: null, focus: null };
  const maxScroll = layout ? layout.scrollHeight - layout.viewHeight : 0;
  const scroll = layout && focus ? Math.min(maxScroll, Math.max(0, focus.top + focus.height / 2 - layout.viewHeight / 2)) : 0;

  useLayoutEffect(() => {
    const context = root.current?.querySelector<HTMLElement>(".context");
    if (context) context.scrollTop = scroll;
    const trace = root.current?.querySelector<HTMLElement>(".trace");
    if (trace) trace.scrollTop = trace.scrollHeight;
    const key = [...(trace?.querySelectorAll(".turn-verdict") ?? [])].map((verdict) => findPhrase(verdict, KEY_REASON)).find(Boolean);
    if (key) CSS.highlights.set(KEY_REASON_HIGHLIGHT, new Highlight(key));
    else CSS.highlights.delete(KEY_REASON_HIGHLIGHT);
  });

  return (
    <AbsoluteFill>
      <div
        ref={root}
        className={pending ? "scaled-run verdict-pending" : "scaled-run"}
        style={{ position: "absolute", width: 1920 / SCALE, height: 1080 / SCALE, transform: `scale(${SCALE})`, transformOrigin: "top left" }}
      >
        <RunViewView {...props} trace={turns} phase={settled ? props.phase : "running"} />
        {layout && lens && (
          <div style={{ position: "absolute", ...layout.column, overflow: "hidden", pointerEvents: "none" }}>
            <ReadingLens {...lens} box={{ ...lens.box, top: lens.box.top - scroll }} />
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
