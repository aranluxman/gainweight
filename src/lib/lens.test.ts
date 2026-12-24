import { describe, expect, it } from 'vitest';
import { landing, rubber, spring } from './lens';

describe('sliding the tab bar', () => {
  it('opens the nearest tab, and a flick helps you reach the next one', () => {
    expect(landing(2.4, 0, 3)).toBe(2);
    expect(landing(2.6, 0, 3)).toBe(3);
    expect(landing(2.9, -6, 3)).toBe(2);
    expect(landing(1.2, 5, 3)).toBe(2);
  });
  it('does not overshoot after a fast slide', () => {
    expect(landing(2, 15, 3)).toBe(2);
    expect(landing(1, -500, 3)).toBe(1);
  });
  it('never leaves the bar', () => {
    expect(landing(-0.4, -20, 3)).toBe(0);
    expect(landing(3.4, 20, 3)).toBe(3);
    expect(rubber(-10, 3)).toBeGreaterThan(-0.3);
    expect(rubber(99, 3)).toBeLessThan(3.3);
    expect(rubber(1.5, 3)).toBe(1.5);
  });
  it('settles on the tab, even with slow frames', () => {
    for (const dt of [0.008, 0.016, 0.032]) {
      let [x, v] = [0, 0];
      for (let t = 0; t < 1; t += dt) [x, v] = spring(x, v, 3, dt);
      expect(x).toBeCloseTo(3, 1);
    }
  });
});
