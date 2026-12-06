import type { CouncilColumn } from "@/lib/runs.types";

/** Each panel's members, as indexes into `solos`: the single-model names they were built from, in first-use order. */
export type PanelLineup = { solos: string[]; panels: { council: string; members: number[] }[] };

/** The panels in `councils`, each member named after the solo council on its model, or its own name if none ran alone. */
export const getPanelLineup = (councils: CouncilColumn[]): PanelLineup => {
  const soloName = new Map(councils.filter(({ members }) => members.length === 1).map(({ label, members }) => [members[0]?.model, label.replace(/^Solo · /, "")]));
  const solos: string[] = [];
  const panels = councils
    .filter(({ members }) => members.length > 1)
    .map(({ id, members }) => ({
      council: id,
      members: members.map(({ name, model }) => {
        const solo = soloName.get(model) ?? name;
        if (!solos.includes(solo)) solos.push(solo);
        return solos.indexOf(solo);
      }),
    }));
  return { solos, panels };
};
