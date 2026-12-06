import { useGrid } from "@/app/_components/grid.hook";
import { GridView } from "@/app/_components/grid.view";
import { Camera, type Shot } from "../Camera";
import { WIDTH } from "../timeline";
import type { SceneProps } from "./scene.types";

/** Wide enough for every scenario column without scrolling. */
const PAGE_WIDTH = 4200;
const OVERVIEW: Omit<Shot, "at"> = { scale: WIDTH / PAGE_WIDTH, x: PAGE_WIDTH / 2, y: 1000 };
/** The top-left corner: the first councils against the first scenarios. */
const CLOSE_UP: Omit<Shot, "at"> = { scale: 1, x: 960, y: 560 };

/** The results page, zoomed out. Optional cue: `zoom` moves in on the top-left of the grid. */
export const GridScene = ({ cues }: SceneProps) => {
  const props = useGrid();
  const shots: Shot[] = [{ at: 0, ...OVERVIEW }];
  if (cues.zoom !== undefined) shots.push({ at: cues.zoom, ...CLOSE_UP });
  return (
    <Camera shots={shots} width={PAGE_WIDTH}>
      <GridView {...props} />
    </Camera>
  );
};
