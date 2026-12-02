// Business rules for the public booking flow (1.1.x).
// Personnel status changes (1.2.2, 1.2.3) are in appointmentAdminService.js.
import crypto from 'crypto';
import * as M from '../Models/appointmentModel.js';
import ValidationError from '../Utils/ValidationError.js';
import { officeToday, officeDateTime, isPastSlot, weekday, isCalendarDate, slotLabel } from '../Utils/time.js';


// [Breakdown 1.1.3] Clients may reschedule/cancel only until this many hours before the appointment
export const CHANGE_CUTOFF_HOURS = Number(process.env.CHANGE_CUTOFF_HOURS) || 24;
const CHANGEABLE = ['Pending', 'Confirmed', 'Rescheduled'];
export const CANCEL_REASONS = ['Schedule conflict', 'No longer needed', 'Booked by mistake', 'Other'];
const VISITOR_TYPES = ['Citizen', 'Student', 'Government', 'Business'];
const LIMITS = { fullName: 120, email: 120, purpose: 1000, reason: 500 };

const pad = (n) => String(n).padStart(2, '0');
const toMin = (t) => { const [h, m] = t.split(':'); return +h * 60 + +m; };
const fmt = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}:00`;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const withSeconds = (t) => (t.length === 5 ? `${t}:00` : t);

// Tumatanggap lang ng string (o numero); iba pang uri ay itinuturing na walang laman
const text = (v) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
const normalizeMobile = (v) => text(v).replace(/[\s-]/g, '').replace(/^\+63/, '0');

// [Breakdown 1.1.2] Slot list from open/close time, slot duration and break
function genSlots(s) {
  const out = [];
  for (let m = toMin(s.open_time); m + s.slot_minutes <= toMin(s.close_time); m += s.slot_minutes) {
    if (m >= toMin(s.break_start) && m < toMin(s.break_end)) continue;
    out.push(fmt(m));
  }
  return out;
}

// [Breakdown 1.1.2] Closed = past date (Philippine time), non-operating weekday, or blocked date
const isClosed = (s, date, blocked) =>
  date < officeToday() || !s.operating_days.split(',').includes(String(weekday(date))) || blocked.has(date);

async function requireService(id, db) {
  const n = Number(id);
  const s = Number.isInteger(n) && n > 0 ? await M.findService(n, db) : null;
  if (!s) throw new ValidationError(404, 'Service not found');
  return s;
}

// [Breakdown 1.1.1] Active services with their schedule (for the booking form)
export const listServices = () => M.getActiveServices();

// [Breakdown 1.1.2] Month view: each day is available / full / closed
export async function getAvailability(serviceId, month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month || '')) throw new ValidationError(400, 'Invalid month');
  const s = await requireService(serviceId);
  const [y, m] = month.split('-').map(Number);
  const range = { from: `${month}-01`, to: `${month}-${pad(new Date(Date.UTC(y, m, 0)).getUTCDate())}` };

  const blocked = new Set(await M.blockedDates(s.id, undefined, range));
  const used = {};
  (await M.usedByMonth(s.id, range.from, range.to)).forEach((r) => (used[`${r.date}|${r.time}`] = r.c));

  const slots = genSlots(s);
  const days = {};
  for (let d = 1; d <= Number(range.to.slice(8)); d++) {
    const date = `${month}-${pad(d)}`;
    if (isClosed(s, date, blocked)) { days[date] = 'closed'; continue; }
    days[date] = slots.some((t) => !isPastSlot(date, t) && (used[`${date}|${t}`] || 0) < s.capacity) ? 'available' : 'full';
  }
  return { days };
}

const addDays = (date, n) => {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
};

// Pinakamaagang bakanteng slot ng bawat serbisyo sa susunod na `days` araw
// (para sa "Next opening" sa home page; isang request lang sa halip na marami).
export async function getNextOpenings(days = 30) {
  const from = officeToday();
  const to = addDays(from, days);
  const services = await M.getActiveServicesFull();

  return Promise.all(services.map(async (s) => {
    const [blockedList, usedRows] = await Promise.all([
      M.blockedDates(s.id, undefined, { from, to }),
      M.usedByMonth(s.id, from, to),
    ]);
    const blocked = new Set(blockedList);
    const used = {};
    usedRows.forEach((r) => (used[`${r.date}|${r.time}`] = r.c));
    const slots = genSlots(s);

    let next = null;
    for (let date = from; !next && date <= to; date = addDays(date, 1)) {
      if (isClosed(s, date, blocked)) continue;
      const time = slots.find((t) => !isPastSlot(date, t) && (used[`${date}|${t}`] || 0) < s.capacity);
      if (time) next = { date, time };
    }
    return {
      id: s.id,
      name: s.name,
      operating_days: s.operating_days,
      open_time: s.open_time,
      close_time: s.close_time,
      slot_minutes: s.slot_minutes,
      break_start: s.break_start,
      break_end: s.break_end,
      next,
    };
  }));
}

// [Breakdown 1.1.2] Day view: valid, non-past slots with remaining capacity
export async function getSlots(serviceId, date) {
  if (!isCalendarDate(date)) throw new ValidationError(400, 'Invalid date');
  const s = await requireService(serviceId);
  if (isClosed(s, date, new Set(await M.blockedDates(s.id, undefined, { from: date, to: date })))) return { slots: [] };
  const used = Object.fromEntries((await M.usedByDate(s.id, date)).map((r) => [r.time, r.c]));
  return {
    slots: genSlots(s).filter((time) => !isPastSlot(date, time)).map((time) => {
      const left = Math.max(0, s.capacity - (used[time] || 0));
      return { time, left, full: left === 0 };
    }),
  };
}

// [Breakdown 1.1.1] Validates and cleans the booking form; returns the cleaned values
function validate(b) {
  const e = {};
  const v = {
    visitorType: text(b.visitorType),
    serviceId: Number(b.serviceId),
    date: text(b.date),
    time: text(b.time),
    purpose: text(b.purpose),
    fullName: text(b.fullName),
    email: text(b.email),
    mobile: normalizeMobile(b.mobile),
  };

  if (!VISITOR_TYPES.includes(v.visitorType)) e.visitorType = 'Choose a visitor type.';
  if (!Number.isInteger(v.serviceId) || v.serviceId <= 0) e.serviceId = 'Select a service.';
  if (!isCalendarDate(v.date)) e.date = 'Choose a valid date.';
  if (!TIME_RE.test(v.time)) e.time = 'Choose a time.';

  if (!v.purpose) e.purpose = 'Tell us what you need help with.';
  else if (v.purpose.length > LIMITS.purpose) e.purpose = `Please keep this under ${LIMITS.purpose} characters.`;

  if (!v.fullName) e.fullName = 'Enter your full name.';
  else if (v.fullName.length > LIMITS.fullName) e.fullName = `Name must not exceed ${LIMITS.fullName} characters.`;

  if (!/^09\d{9}$/.test(v.mobile)) e.mobile = 'Contact number must start with 09 and contain exactly 11 digits.';

  if (v.email && (v.email.length > LIMITS.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)))
    e.email = 'Please enter a valid email address.';

  if (Object.keys(e).length) throw new ValidationError(400, 'Please check your details.', e);
  return { ...v, time: withSeconds(v.time), email: v.email || null };
}

// Sunod-sunod na reference number: TOB-2026-0001, TOB-2026-0002, ... (puro numero, bumabalik sa 0001 kada taon).
const newReference = async (conn, date) => {
  const year = Number(date.slice(0, 4));
  const number = await M.nextReferenceNumber(conn, year);
  return `TOB-${year}-${String(number).padStart(4, '0')}`;
};

// [Breakdown 1.1.1] Saves the request as Pending; capacity is enforced inside a transaction (row lock)
export async function createAppointment(body) {
  const v = validate(body);
  await M.ensureReferenceCounters();

  return M.withTransaction(async (conn) => {
    const s = await M.lockService(conn, v.serviceId); // iwas double-booking
    if (!s) throw new ValidationError(404, 'Service not found');
    const blocked = new Set(await M.blockedDates(s.id, conn, { from: v.date, to: v.date }));
    if (isClosed(s, v.date, blocked) || !genSlots(s).includes(v.time) || isPastSlot(v.date, v.time))
      throw new ValidationError(409, 'That date or time is not available.');
    if ((await M.countSlot(conn, s.id, v.date, v.time)) >= s.capacity)
      throw new ValidationError(409, 'That time slot is already fully booked.');

    let id;
    let reference;
    for (let attempt = 0; !id; attempt++) {
      reference = await newReference(conn, v.date);
      try {
        id = await M.insertAppointment(conn, { ...v, serviceId: s.id, reference });
      } catch (e) {
        if (e.code !== 'ER_DUP_ENTRY' || attempt >= 4) throw e;
      }
    }
    await M.addHistory(conn, {
      appointmentId: id, status: 'Pending', title: 'Request submitted',
      remarks: 'Status set to Pending.', actor: 'Client',
    });
    return { reference, status: 'Pending', service: s.name };
  });
}

// ================= 1.1.3 Tracking, rescheduling, cancellation =================

// Tumatanggap ng TOB-2026-0001 (bago) at ng mga lumang reference na may letra
export function parseReference(ref) {
  const r = text(ref).toUpperCase();
  if (!/^TOB-\d{4}-[0-9A-Z]{4,12}$/.test(r)) throw new ValidationError(400, 'Enter a valid reference number, e.g. TOB-2026-0001.');
  return r;
}

// Bakit hindi na puwedeng baguhin (null = puwede pa)
function changeBlocker(a, now = new Date()) {
  if (!CHANGEABLE.includes(a.status))
    return `This appointment is already ${a.status.toLowerCase()} and can no longer be changed.`;
  if (officeDateTime(a.date, a.time).getTime() - now.getTime() < CHANGE_CUTOFF_HOURS * 3600 * 1000)
    return `Changes can only be made up to ${CHANGE_CUTOFF_HOURS} hours before your appointment. Please contact the Tourism Office.`;
  return null;
}

// Para baguhin o i-cancel, kailangang tugma ang mobile number na ginamit sa booking.
// Dahil dito, hindi na puwedeng i-cancel ng iba ang appointment kahit alam nila ang reference.
function requireOwner(a, mobile) {
  const given = normalizeMobile(mobile);
  const ok = given.length === a.mobile.length &&
    crypto.timingSafeEqual(Buffer.from(given), Buffer.from(a.mobile));
  if (!ok) throw new ValidationError(403, 'The mobile number does not match this appointment.', {
    mobile: 'Enter the mobile number you used when booking.',
  });
}

const notFound = () => new ValidationError(404, "We couldn't find an appointment with that reference number.");

async function loadView(a) {
  const history = await M.getHistory(a.id);
  const blocker = changeBlocker(a);
  return {
    reference: a.reference,
    status: a.status,
    serviceId: a.service_id,
    service: a.service_name,
    visitorType: a.visitor_type,
    fullName: a.full_name,
    date: a.date,
    time: a.time,
    purpose: a.purpose,
    officeRemarks: history.find((h) => h.actor === 'Tourism Office' && h.remarks)?.remarks || null,
    canChange: !blocker,
    changeNotice: blocker || `Changes can be made up to ${CHANGE_CUTOFF_HOURS} hours before your appointment.`,
    cutoffHours: CHANGE_CUTOFF_HOURS,
    history: history.map((h) => ({
      status: h.status, title: h.title, remarks: h.remarks, actor: h.actor, at: h.created_at,
    })),
  };
}

// [Breakdown 1.1.3] Retrieve an appointment by reference number
export async function getAppointment(reference) {
  const a = await M.findByReference(parseReference(reference));
  if (!a) throw notFound();
  return loadView(a);
}

// [Breakdown 1.1.3] Client reschedule: re-checks availability/capacity and marks it for staff review
export async function rescheduleAppointment(reference, body) {
  const ref = parseReference(reference);
  const date = text(body.date);
  const rawTime = text(body.time);
  const e = {};
  if (!isCalendarDate(date)) e.date = 'Choose a valid date.';
  if (!TIME_RE.test(rawTime)) e.time = 'Choose a valid time.';
  if (Object.keys(e).length) throw new ValidationError(400, 'Please choose a new date and time.', e);

  const time = withSeconds(rawTime);
  const reason = text(body.reason).slice(0, LIMITS.reason) || null;

  await M.withTransaction(async (conn) => {
    const a = await M.lockByReference(conn, ref);
    if (!a) throw notFound();
    requireOwner(a, body.mobile);

    const blocker = changeBlocker(a);
    if (blocker) throw new ValidationError(409, blocker);
    if (a.date === date && a.time === time)
      throw new ValidationError(409, 'That is your current schedule. Please choose a different date or time.');

    const s = await M.lockService(conn, a.service_id);
    if (!s) throw new ValidationError(409, 'This service is no longer available. Please contact the Tourism Office.');

    const blocked = new Set(await M.blockedDates(s.id, conn, { from: date, to: date }));
    if (isClosed(s, date, blocked) || !genSlots(s).includes(time))
      throw new ValidationError(409, 'That date or time is not available.');
    if ((await M.countSlot(conn, s.id, date, time)) >= s.capacity)
      throw new ValidationError(409, 'That time slot is already fully booked.');
    if (changeBlocker({ ...a, date, time, status: 'Pending' }))
      throw new ValidationError(409, `Please choose a schedule at least ${CHANGE_CUTOFF_HOURS} hours from now.`);

    await M.updateSchedule(conn, a.id, date, time, 'Rescheduled');
    await M.addHistory(conn, {
      appointmentId: a.id,
      status: 'Rescheduled',
      title: 'Rescheduled by client',
      remarks: `Moved from ${slotLabel(a.date, a.time)} to ${slotLabel(date, time)}.${reason ? ` Reason: ${reason}` : ''}`,
      actor: 'Client',
    });
  });

  return getAppointment(ref);
}

// [Breakdown 1.1.3] Client cancel: requires a reason, frees the slot, logs history
export async function cancelAppointment(reference, body) {
  const ref = parseReference(reference);
  if (!CANCEL_REASONS.includes(body.reason))
    throw new ValidationError(400, 'Please select a reason for cancelling.', { reason: 'Select a reason.' });
  const remarks = text(body.remarks).slice(0, LIMITS.reason);

  await M.withTransaction(async (conn) => {
    const a = await M.lockByReference(conn, ref);
    if (!a) throw notFound();
    requireOwner(a, body.mobile);
    const blocker = changeBlocker(a);
    if (blocker) throw new ValidationError(409, blocker);

    await M.updateStatus(conn, a.id, 'Cancelled'); // lalaya ang slot (hindi na ACTIVE)
    await M.addHistory(conn, {
      appointmentId: a.id, status: 'Cancelled', title: 'Cancelled by client',
      remarks: `Reason: ${body.reason}.${remarks ? ` ${remarks}` : ''}`, actor: 'Client',
    });
  });
  return getAppointment(ref);
}
