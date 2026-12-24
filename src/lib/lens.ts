/** The physics of the tab bar's glass lens. Positions count in tabs: 0 is the first, 1 the second. */

/** Past the first or last tab it follows less and less, like stretching rubber. */
export function rubber(p: number, last: number): number {
  const give = (over: number) => (over * 0.3) / (1 + over);
  return p < 0 ? -give(-p) : p > last ? last + give(p - last) : p;
}

/**
 * The tab to open on release. A flick (`v`, in tabs per second) helps you reach the next one, but
 * never carries past a tab you're already on, however fast you got there.
 */
export function landing(p: number, v: number, last: number): number {
  const coast = Math.max(-0.45, Math.min(0.45, v * 0.12));
  return Math.max(0, Math.min(last, Math.round(p + coast)));
}

/** One step of a spring. `response` is roughly how many seconds it takes; damping 1 means no bounce. */
export function spring(x: number, v: number, to: number, dt: number, response = 0.32, damping = 0.82): [x: number, v: number] {
  const w = (2 * Math.PI) / response;
  // Small steps, so a slow frame can't make it explode.
  const n = Math.max(1, Math.ceil(dt / 0.004));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    v += (-w * w * (x - to) - 2 * damping * w * v) * h;
    x += v * h;
  }
  return [x, v];
}
