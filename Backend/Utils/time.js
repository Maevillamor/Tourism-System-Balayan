// Lahat ng petsa at oras ng opisina ay Philippine time (UTC+8, walang DST).
// Hindi puwedeng umasa sa timezone ng server: UTC ang Vercel, kaya mali ang
// "ngayon" doon nang hanggang 8 oras kung local time ang gagamitin.
export const OFFICE_UTC_OFFSET = '+08:00';
const OFFSET_MS = 8 * 60 * 60 * 1000;

const pad = (n) => String(n).padStart(2, '0');

// 'YYYY-MM-DD' ng araw ngayon sa Pilipinas
export const officeToday = (now = new Date()) => {
  const d = new Date(now.getTime() + OFFSET_MS);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};

// Date object para sa isang petsa at oras sa Pilipinas ('HH:MM' o 'HH:MM:SS')
export const officeDateTime = (date, time = '00:00:00') => {
  const t = time.length === 5 ? `${time}:00` : time;
  return new Date(`${date}T${t}${OFFICE_UTC_OFFSET}`);
};

// Lumipas na ba ang slot na ito (Philippine time)?
export const isPastSlot = (date, time, now = new Date()) => officeDateTime(date, time) <= now;

// 0 = Sunday ... 6 = Saturday para sa isang 'YYYY-MM-DD' (hindi apektado ng timezone)
export const weekday = (date) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

// Totoong petsa ba sa kalendaryo ang 'YYYY-MM-DD'?
export const isCalendarDate = (value) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof value === 'string' ? value : '');
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const parsed = new Date(Date.UTC(y, mo - 1, d));
  return parsed.getUTCFullYear() === y && parsed.getUTCMonth() === mo - 1 && parsed.getUTCDate() === d;
};

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Babasahin ng tao: 'Fri, Dec 4, 8:00 AM' (para sa history remarks)
export const slotLabel = (date, time) => {
  const [, m, d] = date.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  const hour12 = h % 12 || 12;
  return `${DAY_NAMES[weekday(date)]}, ${MONTH_NAMES[m - 1]} ${d}, ${hour12}:${pad(min)} ${h < 12 ? 'AM' : 'PM'}`;
};
