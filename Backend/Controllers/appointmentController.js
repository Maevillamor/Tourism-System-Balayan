// Public controllers -> Services/appointmentService.js.
// Controllers: tumanggap ng request, tumawag sa Service, nagbalik ng response
import { linkForAppointment } from '../Services/surveyLinkService.js';
import * as S from '../Services/appointmentService.js';
import { clientIp, hit, isLimited } from '../Utils/rateLimit.js';
import ValidationError from '../Utils/ValidationError.js';

const fail = (res, e) => {
  if (e instanceof ValidationError) return res.status(e.statusCode).json({ error: e.message, errors: e.errors });
  console.error(e);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
};

// Limits per IP. Lookups count only misses (maling reference / mobile number).
const LOOKUP = { max: 20, window: 10 * 60 };
const BOOKING = { max: 20, window: 60 * 60 };
const busy = (res, message) => res.status(429).json({ error: message });

// Pinapatakbo ang fn; kapag 403/404 ang resulta, binibilang bilang maling subok
async function guardedLookup(req, res, fn) {
  const key = `lookup:${clientIp(req)}`;
  if (await isLimited(key, LOOKUP.max))
    return busy(res, 'Too many attempts. Please wait a few minutes and try again.');
  try {
    return await fn();
  } catch (e) {
    if (e.statusCode === 403 || e.statusCode === 404) await hit(key, LOOKUP.window);
    throw e;
  }
}

// [Breakdown 1.1.1] Service list for the booking form (rarely changes, so cache briefly)
export const getServices = async (_req, res) => {
  try {
    res.set('Cache-Control', 'public, max-age=60');
    res.json(await S.listServices());
  } catch (e) { fail(res, e); }
};

// Earliest open slot per service (home page)
export const getOpenings = async (_req, res) => {
  try {
    res.set('Cache-Control', 'public, max-age=60');
    res.json(await S.getNextOpenings());
  } catch (e) { fail(res, e); }
};

// [Breakdown 1.1.2] Calendar day statuses
export const getAvailability = async (req, res) => {
  try { res.json(await S.getAvailability(req.query.serviceId, req.query.month)); } catch (e) { fail(res, e); }
};

// [Breakdown 1.1.2] Slot list with capacity left
export const getSlots = async (req, res) => {
  try { res.json(await S.getSlots(req.query.serviceId, req.query.date)); } catch (e) { fail(res, e); }
};

// [Breakdown 1.1.1] Create request; responds 201 with the reference number
export const createAppointment = async (req, res) => {
  const key = `booking:${clientIp(req)}`;
  try {
    if (await isLimited(key, BOOKING.max))
      return busy(res, 'Too many booking requests from your network. Please try again later.');
    const created = await S.createAppointment(req.body || {});
    await hit(key, BOOKING.window);
    res.status(201).json(created);
  } catch (e) { fail(res, e); }
};

// [Breakdown 1.1.3] Status tracking by reference number
export const getAppointment = async (req, res) => {
  try {
    const data = await guardedLookup(req, res, () => S.getAppointment(req.params.reference));
    if (!data || res.headersSent) return;
    if (data.status === 'Completed') {
      try { data.survey = await linkForAppointment(data.reference); }
      catch (e) { console.error(e); }
    }
    res.set('Cache-Control', 'no-store');
    res.json(data);
  } catch (e) { fail(res, e); }
};

// [Breakdown 1.1.3] Client reschedule (needs the booking mobile number)
export const rescheduleAppointment = async (req, res) => {
  try {
    const data = await guardedLookup(req, res, () => S.rescheduleAppointment(req.params.reference, req.body || {}));
    if (data && !res.headersSent) res.json(data);
  } catch (e) { fail(res, e); }
};

// [Breakdown 1.1.3] Client cancellation (needs the booking mobile number)
export const cancelAppointment = async (req, res) => {
  try {
    const data = await guardedLookup(req, res, () => S.cancelAppointment(req.params.reference, req.body || {}));
    if (data && !res.headersSent) res.json(data);
  } catch (e) { fail(res, e); }
};
