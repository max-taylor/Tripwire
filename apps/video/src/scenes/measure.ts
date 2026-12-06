export type Box = { top: number; left: number; width: number; height: number };

/**
 * `target`'s box in the root's own pixels, or null while the root isn't laid out. The scale comes from the screen, as Studio's player shrinks the frame too.
 * Rounded to whole pixels: callers store it in state after every render, and sub-pixel jitter from scaling would set it forever.
 */
export const toBox = (root: HTMLElement, target: Element | Range): Box | null => {
  if (root.offsetWidth === 0) return null; // hidden, e.g. Studio mounting a scene before it plays
  const outer = root.getBoundingClientRect();
  const inner = target.getBoundingClientRect();
  const scale = outer.width / root.offsetWidth;
  const toPixels = (value: number) => Math.round(value / scale);
  return { top: toPixels(inner.top - outer.top), left: toPixels(inner.left - outer.left), width: toPixels(inner.width), height: toPixels(inner.height) };
};
