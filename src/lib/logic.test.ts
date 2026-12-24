import { describe, expect, it } from 'vitest';
import {
  computeStreak,
  emptyDay,
  gainStats,
  isDayComplete,
  bestStreak,
  goalWeightAt,
  twoWeekChange,
  requiredItems,
} from './logic';
import { defaultSettings } from './seed';
import type { DayLog, WeighIn } from './types';

const settings = { ...defaultSettings(), startDate: '2026-11-01', startWeight: 128.6, goalWeight: 140, weeklyGoal: 0.5 };
settings.checklist = { ...settings.checklist, snack: true, smoothie: true };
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

describe('best streak', () => {
  it('finds the longest run even if it is over', () => {
    const days = { '2026-12-01': complete(), '2026-12-02': complete(), '2026-12-03': complete(), '2026-12-05': complete() };
    expect(bestStreak(days, required)).toBe(3);
  });
});

describe('goal line', () => {
  it('climbs by the weekly goal and stops at the goal weight', () => {
    expect(goalWeightAt(settings, '2026-11-15')).toBe(129.6);
    expect(goalWeightAt(settings, '2028-11-15')).toBe(140);
  });
  it('goes down when losing and stays flat when maintaining', () => {
    const lose = { startWeight: 200, goalWeight: 180, weeklyGoal: -1, startDate: '2026-11-01' };
    expect(goalWeightAt(lose, '2026-11-15')).toBe(198);
    expect(goalWeightAt(lose, '2027-11-15')).toBe(180);
    expect(goalWeightAt({ ...lose, weeklyGoal: 0 }, '2027-11-15')).toBe(200);
  });
});

describe('change over 2 weeks', () => {
  const w = (date: string, weight: number): WeighIn => ({ id: date, date, weight });
  it('needs 2 weeks of data', () => {
    expect(twoWeekChange(settings, [])).toBeNull();
    expect(twoWeekChange(settings, [w('2026-11-08', 128.6)])).toBeNull();
  });
  it('compares with the last reading at least 14 days older, start weight included', () => {
    expect(twoWeekChange(settings, [w('2026-11-08', 129.0), w('2026-11-15', 129.3), w('2026-11-22', 129.8)])).toBe(0.8);
    expect(twoWeekChange(settings, [w('2026-11-15', 128.2)])).toBe(-0.4);
  });
});
