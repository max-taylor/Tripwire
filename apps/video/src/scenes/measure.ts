export type Box = { top: number; left: number; width: number; height: number };

/** `target`'s box in the root's own pixels, or null while the root isn't laid out. The scale comes from the screen, as Studio's player shrinks the frame too. */
export const toBox = (root: HTMLElement, target: Element | Range): Box | null => {
  if (root.offsetWidth === 0) return null; // hidden, e.g. Studio mounting a scene before it plays
  const outer = root.getBoundingClientRect();
  const inner = target.getBoundingClientRect();
  const scale = outer.width / root.offsetWidth;
  return { top: (inner.top - outer.top) / scale, left: (inner.left - outer.left) / scale, width: inner.width / scale, height: inner.height / scale };
};
