import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCells, daysInMonth, defaultCount, monthDays, parseISODate } from './dates.js';

test('Monday through Friday default to 1, and weekends default to 0', () => {
  assert.equal(defaultCount('2026-12-01'), 1);
  assert.equal(defaultCount('2026-12-04'), 1);
  assert.equal(defaultCount('2026-12-05'), 0);
  assert.equal(defaultCount('2026-12-06'), 0);
  assert.equal(defaultCount('2026-12-07'), 1);
});

test('month length follows the calendar', () => {
  assert.equal(daysInMonth(2026, 12), 31);
  assert.equal(daysInMonth(2024, 2), 29);
  assert.equal(daysInMonth(2026, 2), 28);
});

test('invalid calendar dates are rejected', () => {
  assert.equal(parseISODate('2026-02-31'), null);
  assert.equal(parseISODate('12/01/2026'), null);
});

test('December 2026 marks Saturday and Sunday as weekends', () => {
  const days = monthDays(2026, 12);
  assert.equal(days.length, 31);
  assert.equal(days[0].weekend, false);
  assert.equal(days[4].date, '2026-12-05');
  assert.equal(days[4].weekend, true);
  assert.equal(days[4].defaultCount, 0);
});

test('stored counts override the weekday default', () => {
  const days = monthDays(2026, 12).slice(0, 2);
  const cells = buildCells(
    days,
    [{ user: { toString: () => 'a' }, date: '2026-12-01', count: 0 }],
    ['a'],
  );
  assert.deepEqual(cells.a['2026-12-01'], { count: 0, explicit: true });
  assert.deepEqual(cells.a['2026-12-02'], { count: 1, explicit: false });
});
