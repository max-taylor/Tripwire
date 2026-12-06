import { AbsoluteFill } from "remotion";
import type { SceneProps } from "./scene.types";

/** Placeholder for a section whose scene isn't built yet: shows its script, so timing can be checked against the voice. */
export const TextScene = ({ text }: SceneProps) => (
  <AbsoluteFill style={{ justifyContent: "center", padding: 160 }}>
    <p style={{ fontSize: 56, lineHeight: 1.35, margin: 0, color: "var(--ink-soft)" }}>{text}</p>
  </AbsoluteFill>
);
