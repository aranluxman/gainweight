import { describe, expect, it } from 'vitest';
import { nextPhoto, timeBetween } from './looks';
import { emptyDay } from './logic';
import { readResult, results, showChange, showResult } from './strength';
import { exportJSON, fromDay, freshData } from './storage';
import { defaultSettings } from './seed';

describe('progress photos', () => {
  it('says how far apart two photos are', () => {
    expect(timeBetween('2027-01-01', '2027-01-01')).toBe('0 days');
    expect(timeBetween('2027-01-01', '2027-01-02')).toBe('1 day');
    expect(timeBetween('2027-01-01', '2027-01-29')).toBe('4 weeks');
    expect(timeBetween('2027-01-15', '2027-07-15')).toBe('6 months');
    expect(timeBetween('2027-07-14', '2027-01-15')).toBe('5 months');
    expect(timeBetween('2027-01-01', '2028-01-01')).toBe('1 year');
    expect(timeBetween('2027-01-01', '2028-03-01')).toBe('14 months');
    expect(timeBetween('2027-01-01', '2029-06-01')).toBe('2 years');
  });
  it('suggests the next one 4 weeks after the newest, and never before the first', () => {
    expect(nextPhoto([])).toBeNull();
    expect(nextPhoto([{ date: '2027-01-10' }, { date: '2026-12-01' }])).toBe('2027-02-07');
  });
});

describe('strength', () => {
  const days = { '2027-01-20': { ...emptyDay(), strength: { pushups: 32 } }, '2026-12-01': { ...emptyDay(), strength: { pushups: 20, pullups: 0 } }, '2026-12-05': emptyDay() };
  it('lists results oldest first, and a 0 counts', () => {
    expect(results(days, 'pushups').map((r) => r.value)).toEqual([20, 32]);
    expect(results(days, 'pullups')).toEqual([{ date: '2026-12-01', value: 0 }]);
    expect(results(days, 'plank')).toEqual([]);
  });
  it('shows planks as minutes and seconds', () => {
    expect(showResult('plank', 305)).toBe('5:05');
    expect(showChange('plank', 65)).toBe('+1:05');
    expect(showChange('pushups', -3)).toBe('−3');
    expect(showChange('pushups', 0)).toBe('Same');
  });
  it('refuses numbers that can’t be right', () => {
    expect(readResult('pushups', '')).toBeNull();
    expect(readResult('pushups', '0')).toBe(0);
    expect(readResult('pushups', '12.5')).toBeNull();
    expect(readResult('pushups', '-4')).toBeNull();
    expect(readResult('pushups', '99999')).toBeNull();
    expect(readResult('plank', '30', '2')).toBe(150);
    expect(readResult('plank', '', '5')).toBe(300);
    expect(readResult('plank', '0', '0')).toBeNull();
  });
  it('survives a trip through the account and is in the download', () => {
    expect(fromDay(JSON.parse(JSON.stringify(days['2027-01-20']))).strength).toEqual({ pushups: 32 });
    expect(exportJSON({ ...freshData(defaultSettings()), days })).toContain('"pushups": 32');
  });
});
