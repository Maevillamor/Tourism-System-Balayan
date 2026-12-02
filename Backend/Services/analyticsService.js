import * as M from '../Models/analyticsModel.js';
import ValidationError from '../Utils/ValidationError.js';
import { officeToday } from '../Utils/time.js';


export const SUMMARY_STATUSES = [
  'Pending', 'Confirmed', 'Declined', 'Cancelled', 'Completed', 'No-show', 'Rescheduled',
];

const pad = (n) => String(n).padStart(2, '0');
const toIso = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const todayStr = () => officeToday(); // Philippine date, kahit UTC ang server

function parseDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  const real = date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
  return real ? date : null;
}


export function getRanges(dateStr) {
  const date = parseDate(dateStr);
  if (!date) throw new ValidationError(400, 'Invalid date. Use the format YYYY-MM-DD.');

  const weekStart = new Date(date);
  weekStart.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7)); 
  const weekEnd = new Date(weekStart);
  weekEnd.setUTCDate(weekStart.getUTCDate() + 6); 

  const y = date.getUTCFullYear();
  const m = date.getUTCMonth();

  return {
    daily: { from: toIso(date), to: toIso(date) },
    weekly: { from: toIso(weekStart), to: toIso(weekEnd) },
    monthly: { from: toIso(new Date(Date.UTC(y, m, 1))), to: toIso(new Date(Date.UTC(y, m + 1, 0))) },
  };
}

export function buildPeriod(range, rows) {
  const counts = Object.fromEntries(SUMMARY_STATUSES.map((s) => [s, 0]));
  for (const row of rows) {
    if (row.status in counts) counts[row.status] += Number(row.c);
  }
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  return { from: range.from, to: range.to, total, counts };
}


export async function getAppointmentSummary(dateInput) {
  const date = dateInput || todayStr();
  const ranges = getRanges(date);

  const [daily, weekly, monthly] = await Promise.all(
    ['daily', 'weekly', 'monthly'].map((key) => M.countByStatus(ranges[key].from, ranges[key].to))
  );

  return {
    date,
    statuses: SUMMARY_STATUSES,
    periods: {
      daily: buildPeriod(ranges.daily, daily),
      weekly: buildPeriod(ranges.weekly, weekly),
      monthly: buildPeriod(ranges.monthly, monthly),
    },
  };
}


export const DEMAND_EXCLUDED_STATUSES = [];
export const DAILY_MAX_DAYS = 31;
export const WEEKLY_MAX_DAYS = 120;

export const MAX_RANGE_DAYS = 366;
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const DAY_MS = 24 * 60 * 60 * 1000;
const addDays = (date, n) => new Date(date.getTime() + n * DAY_MS);
const maxIso = (a, b) => (a > b ? a : b);
const minIso = (a, b) => (a < b ? a : b);

export function resolveRange(fromInput, toInput) {
  const to = toInput || todayStr();
  const toDate = parseDate(to);
  if (!toDate) throw new ValidationError(400, 'Invalid end date. Use the format YYYY-MM-DD.');

  const from = fromInput || toIso(addDays(toDate, -29));
  const fromDate = parseDate(from);
  if (!fromDate) throw new ValidationError(400, 'Invalid start date. Use the format YYYY-MM-DD.');

  if (fromDate > toDate) throw new ValidationError(400, 'The start date must not be later than the end date.');

  const days = Math.round((toDate - fromDate) / DAY_MS) + 1;
  if (days > MAX_RANGE_DAYS) throw new ValidationError(400, `Please choose a period of ${MAX_RANGE_DAYS} days or less.`);

  return { from, to, days };
}

export const pickGranularity = (days) =>
  days <= DAILY_MAX_DAYS ? 'daily' : days <= WEEKLY_MAX_DAYS ? 'weekly' : 'monthly';


export function buildBuckets(from, to, granularity) {
  const start = parseDate(from);
  const end = parseDate(to);
  const buckets = [];

  if (granularity === 'daily') {
    for (let d = start; d <= end; d = addDays(d, 1)) buckets.push({ from: toIso(d), to: toIso(d) });
  } else if (granularity === 'weekly') {
    let monday = addDays(start, -((start.getUTCDay() + 6) % 7));
    for (; monday <= end; monday = addDays(monday, 7)) {
      buckets.push({ from: maxIso(toIso(monday), from), to: minIso(toIso(addDays(monday, 6)), to) });
    }
  } else {
    let first = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
    for (; first <= end; first = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 1))) {
      const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0));
      buckets.push({ from: maxIso(toIso(first), from), to: minIso(toIso(last), to) });
    }
  }
  return buckets;
}

export async function getAppointmentTrends(fromInput, toInput) {
  const { from, to, days } = resolveRange(fromInput, toInput);
  const granularity = pickGranularity(days);

  const [dateRows, serviceRows, timeRows] = await Promise.all([
    M.countByDate(from, to, DEMAND_EXCLUDED_STATUSES),
    M.countByService(from, to, DEMAND_EXCLUDED_STATUSES),
    M.countByTimeSlot(from, to, DEMAND_EXCLUDED_STATUSES),
  ]);

  const perDate = dateRows.map((r) => ({ date: String(r.date).slice(0, 10), c: Number(r.c) }));
  const total = perDate.reduce((sum, r) => sum + r.c, 0);

  const trend = buildBuckets(from, to, granularity).map((b) => ({
    from: b.from,
    to: b.to,
    total: perDate.filter((r) => r.date >= b.from && r.date <= b.to).reduce((sum, r) => sum + r.c, 0),
  }));

  const weekdayTotals = Array(7).fill(0);
  perDate.forEach((r) => { weekdayTotals[(parseDate(r.date).getUTCDay() + 6) % 7] += r.c; });
  const weekdays = WEEKDAYS.map((day, i) => ({ day, short: day.slice(0, 3), total: weekdayTotals[i] }));

  const timeSlots = timeRows.map((r) => ({ time: r.slot, total: Number(r.c) }));

  const services = serviceRows.map((r) => ({
    id: r.id,
    name: r.name,
    total: Number(r.c),
    percent: total ? Math.round((Number(r.c) / total) * 1000) / 10 : 0,
  }));

  const top = (list) => list.reduce((best, item) => (item.total > (best?.total ?? 0) ? item : best), null);
  const busiestDay = top(weekdays);
  const busiestSlot = top(timeSlots);

  return {
    from,
    to,
    days,
    granularity,
    total,
    trend,
    services,
    weekdays,
    timeSlots,
    busiest: {
      day: busiestDay && { name: busiestDay.day, total: busiestDay.total },
      timeSlot: busiestSlot && { time: busiestSlot.time, total: busiestSlot.total },
    },
  };
}
