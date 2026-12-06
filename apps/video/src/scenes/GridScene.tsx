import { useGrid } from "@/app/_components/grid.hook";
import { GridView } from "@/app/_components/grid.view";
import { usePolling } from "@/hooks/use-polling";
import type { Grid } from "@/lib/runs.types";
import { useLayoutEffect, useRef, useState } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Camera, type Shot } from "../Camera";
import { HEIGHT, WIDTH } from "../timeline";
import { CLAMP, getCueFrames, progress } from "./animate";
import { type Box, toBox } from "./measure";
import { getWallTravel, ScenarioTitle, ScenarioWall } from "./ScenarioWall";
import type { SceneProps } from "./scene.types";

/** Wide enough for every scenario column without scrolling. */
const PAGE_WIDTH = 4200;
const OVERVIEW: Omit<Shot, "at"> = { scale: WIDTH / PAGE_WIDTH, x: PAGE_WIDTH / 2, y: 1000 };
/** The top-left corner: the first councils against the first scenarios. */
const CLOSE_UP: Omit<Shot, "at"> = { scale: 1, x: 960, y: 560 };
const FADE_FRAMES = 12;
/** From the `scenarios` cue to the typed title fading out for the cards. */
const TITLE_FRAMES = 90;
/** Held on the top-left corner before the pan sets off. */
const PAN_HOLD = 15;

const CUES = ["scenarios", "grid", "zoom"] as const;
const FALLBACK_GAP = 6;

/** The grid table's box in page pixels, for the pan to end on its bottom-right corner. */
const useTableBox = () => {
  const page = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  useLayoutEffect(() => {
    const table = page.current?.querySelector(".grid");
    if (!page.current || !table) return;
    const next = toBox(page.current, table);
    if (next && JSON.stringify(next) !== JSON.stringify(box)) setBox(next);
  });
  return { page, box };
};

/**
 * "35 scenarios" typed out at the `scenarios` cue, then every scenario as a card, scrolling up. At `grid` the results grid fades in on its top-left
 * corner and pans diagonally to the bottom-right; at `zoom` it pulls back to show the whole page.
 */
export const GridScene = ({ cues }: SceneProps) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const props = useGrid();
  const rows = usePolling<Grid>("/api/runs").data?.rows ?? [];
  const { page, box } = useTableBox();
  const at = getCueFrames(cues, CUES, fps, FALLBACK_GAP);

  const cardsAt = at.scenarios + TITLE_FRAMES;
  const titleOut = progress(frame, cardsAt - FADE_FRAMES, FADE_FRAMES);
  const cardsIn = progress(frame, cardsAt, FADE_FRAMES);
  const scroll = interpolate(frame, [cardsAt, at.grid], [0, getWallTravel(rows.length)], CLAMP);
  const gridIn = progress(frame, at.grid, FADE_FRAMES);

  const shots: Shot[] = [{ at: 0, ...CLOSE_UP }];
  if (box) {
    const panStart = at.grid + PAN_HOLD;
    const corner = { x: box.left + box.width - WIDTH / 2, y: box.top + box.height - HEIGHT / 2 };
    shots.push({ at: panStart, scale: 1, ...corner, frames: Math.max(1, at.zoom - panStart) });
  }
  shots.push({ at: at.zoom, ...OVERVIEW });

  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ opacity: 1 - titleOut }}>
        <ScenarioTitle rows={rows} frame={frame} start={at.scenarios} />
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: cardsIn * (1 - gridIn) }}>
        <ScenarioWall rows={rows} scroll={scroll} />
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: gridIn }}>
        <Camera shots={shots} width={PAGE_WIDTH}>
          <div ref={page}>
            <GridView {...props} defaultTab="scenarios" tablesOpen />
          </div>
        </Camera>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
