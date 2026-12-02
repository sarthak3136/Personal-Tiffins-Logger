const WEEKDAYS = new Set([1, 2, 3, 4, 5]);

export function parseISODate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day, iso: value, dow: date.getUTCDay() };
}

export function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isoDate(year, month, day) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function defaultCount(iso) {
  const parsed = typeof iso === 'string' ? parseISODate(iso) : iso;
  if (!parsed) return 0;
  return WEEKDAYS.has(parsed.dow) ? 1 : 0;
}

export function monthDays(year, month) {
  const total = daysInMonth(year, month);
  const days = [];
  for (let day = 1; day <= total; day += 1) {
    const iso = isoDate(year, month, day);
    const parsed = parseISODate(iso);
    days.push({
      date: iso,
      dow: parsed.dow,
      weekend: parsed.dow === 0 || parsed.dow === 6,
      defaultCount: WEEKDAYS.has(parsed.dow) ? 1 : 0,
    });
  }
  return days;
}

export function buildCells(days, entries, memberIds) {
  const overrides = new Map();
  for (const entry of entries) {
    overrides.set(`${entry.user.toString()}:${entry.date}`, entry.count);
  }

  const cells = {};
  for (const memberId of memberIds) {
    cells[memberId] = {};
    for (const day of days) {
      const override = overrides.get(`${memberId}:${day.date}`);
      cells[memberId][day.date] = override === undefined
        ? { count: day.defaultCount, explicit: false }
        : { count: override, explicit: true };
    }
  }
  return cells;
}
