import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadJetBrainsMono } from "@remotion/google-fonts/JetBrainsMono";
import { loadFont as loadSpaceGrotesk } from "@remotion/google-fonts/SpaceGrotesk";
import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill } from "remotion";
import "@/app/globals.css";
import "./video-theme.css";

const { fontFamily: body } = loadInter("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] });
const { fontFamily: display } = loadSpaceGrotesk("normal", { weights: ["500", "700"], subsets: ["latin"] });
const { fontFamily: mono } = loadJetBrainsMono("normal", { weights: ["400", "500"], subsets: ["latin"] });

/** The run view's fonts, under the CSS variables its stylesheet reads (next/font sets them there). */
const FONT_VARIABLES = { "--font-body": body, "--font-display": display, "--font-mono": mono } as CSSProperties;

export const Theme = ({ children }: { children: ReactNode }) => (
  <AbsoluteFill className="video-theme" style={{ ...FONT_VARIABLES, background: "var(--ground)", color: "var(--ink)", fontFamily: "var(--font-body)" }}>
    {children}
  </AbsoluteFill>
);
