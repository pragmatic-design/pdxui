const short = (tag: string): string => (tag || '').replace(/^pdx-/, '');

/** Deterministic accent hue (0-360) hashed from the tag — stable per component. */
export function hueFor(tag: string): number {
  const s = short(tag);
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % 360;
}
