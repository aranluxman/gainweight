import { describe, expect, it } from 'vitest';
import {
  computeStreak,
  emptyDay,
  gainStats,
  isDayComplete,
  isNotMoving,
  requiredItems,
  weeklyEggs,
} from './logic';
import { defaultSettings } from './seed';
import type { DayLog, WeighIn } from './types';

const settings = { ...defaultSettings(), startDate: '2026-11-01', startWeight: 128.6 };
const required = requiredItems(settings);

const complete = (): DayLog => ({
  ...emptyDay(),
  checks: { breakfast: true, snack: true, lunch: true, smoothie: true, dinner: true },
});

describe('streak', () => {
  it('requires every meal box plus the smoothie', () => {
    const day = complete();
    expect(isDayComplete(day, required)).toBe(true);
    day.checks.smoothie = false;
    expect(isDayComplete(day, required)).toBe(false);
  });

  it('does not need workout or sleep for a complete day', () => {
    expect(required).not.toContain('workout');
    expect(required).not.toContain('sleep');
  });

  it('counts consecutive complete days ending today', () => {
    const days = { '2026-12-17': complete(), '2026-12-18': complete(), '2026-12-19': complete() };
    expect(computeStreak(days, required, '2026-12-19')).toBe(3);
  });

  it('keeps the streak alive while today is still in progress', () => {
    const days = { '2026-12-17': complete(), '2026-12-18': complete(), '2026-12-19': emptyDay() };
    expect(computeStreak(days, required, '2026-12-19')).toBe(2);
  });

  it('breaks on a missed day', () => {
    const days = { '2026-12-15': complete(), '2026-12-16': complete(), '2026-12-18': complete() };
    expect(computeStreak(days, required, '2026-12-19')).toBe(1);
  });

  it('is zero with no data', () => {
    expect(computeStreak({}, required, '2026-12-19')).toBe(0);
  });

  it('ignores meal boxes switched off in settings', () => {
    const s = { checklist: { ...settings.checklist, snack: false } };
    const day = complete();
    day.checks.snack = false;
    expect(isDayComplete(day, requiredItems(s))).toBe(true);
  });
});

describe('weekly eggs', () => {
  const withEggs = (eggs: number): DayLog => ({ ...emptyDay(), eggs });

  it('sums Monday to Sunday of the week', () => {
    // 2026-12-14 is a Monday, 2026-12-20 is a Sunday
    const days = {
      '2026-12-13': withEggs(9), // previous Sunday, excluded
      '2026-12-14': withEggs(3),
      '2026-12-15': withEggs(3),
      '2026-12-19': withEggs(2),
      '2026-12-20': withEggs(3),
      '2026-12-21': withEggs(9), // next Monday, excluded
    };
    expect(weeklyEggs(days, '2026-12-19')).toBe(11);
    expect(weeklyEggs(days, '2026-12-14')).toBe(11);
    expect(weeklyEggs(days, '2026-12-20')).toBe(11);
  });

  it('is zero for an empty week', () => {
    expect(weeklyEggs({}, '2026-12-19')).toBe(0);
  });
});

describe('average gain per week', () => {
  const w = (date: string, weight: number): WeighIn => ({ id: date, date, weight });

  it('divides total gain by weeks since start', () => {
    // 42 days = 6 weeks, +2.8 lb
    const stats = gainStats(settings, [w('2026-11-15', 129.5), w('2026-12-13', 131.4)]);
    expect(stats.gained).toBe(2.8);
    expect(stats.weeks).toBe(6);
    expect(stats.avgPerWeek).toBe(0.47);
    expect(stats.current).toBe(131.4);
  });

  it('uses the latest weigh-in even if entered out of order', () => {
    const stats = gainStats(settings, [w('2026-12-13', 131.4), w('2026-11-15', 129.5)]);
    expect(stats.current).toBe(131.4);
  });

  it('returns null before a full week of data', () => {
    const stats = gainStats(settings, [w('2026-11-05', 129)]);
    expect(stats.avgPerWeek).toBeNull();
  });

  it('handles no weigh-ins', () => {
    const stats = gainStats(settings, []);
    expect(stats).toMatchObject({ current: 128.6, gained: 0, weeks: 0, avgPerWeek: null });
  });
});

describe('not moving in 2 weeks rule', () => {
  const w = (date: string, weight: number): WeighIn => ({ id: date, date, weight });

  it('is false without 2 weeks of data', () => {
    expect(isNotMoving(settings, [])).toBe(false);
    expect(isNotMoving(settings, [w('2026-11-08', 128.6)])).toBe(false);
  });

  it('fires when weight is flat over 2 weeks', () => {
    expect(isNotMoving(settings, [w('2026-11-08', 129.4), w('2026-11-15', 129.6), w('2026-11-22', 129.4)])).toBe(true);
  });

  it('fires when weight dropped over 2 weeks', () => {
    expect(isNotMoving(settings, [w('2026-11-15', 128.2)])).toBe(true);
  });

  it('stays quiet when weight went up', () => {
    expect(isNotMoving(settings, [w('2026-11-08', 129.0), w('2026-11-15', 129.3), w('2026-11-22', 129.8)])).toBe(false);
  });

  it('compares against the start weight when that is the only older reading', () => {
    expect(isNotMoving(settings, [w('2026-11-15', 129.1)])).toBe(false);
  });
});
