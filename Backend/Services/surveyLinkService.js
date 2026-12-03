import crypto from 'crypto';
import QRCode from 'qrcode';
import * as Link from '../Models/surveyLinkModel.js';
import * as Appt from '../Models/appointmentModel.js';
import ValidationError from '../Utils/ValidationError.js';

const baseUrl = () => (process.env.SURVEY_BASE_URL || 'https://tourismsystembalayan-two.vercel.app').replace(/\/$/, '');
const QR_OPTIONS = { width: 400, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#0b3b3c', light: '#ffffff' } };
const apptDays = () => Number(process.env.SURVEY_LINK_DAYS) || 14;

const newToken = () => crypto.randomBytes(24).toString('base64url');

async function activeRow(appointmentId, days) {
  let row = await Link.findActiveLink(appointmentId);
  if (!row) {
    const token = newToken();
    await Link.insertLink(token, appointmentId, days);
    row = await Link.findByToken(token);
  }
  return row;
}

async function getOrCreate(appointmentId, days) {
  const row = await activeRow(appointmentId, days);
  const link = `${baseUrl()}/survey?token=${row.token}`;
  const qr = await QRCode.toDataURL(link, QR_OPTIONS);
  return { link, qr, expiresAt: row.expires_at };
}

export async function linkForAppointment(reference) {
  const a = await Appt.findByReference(String(reference).trim());
  if (!a) throw new ValidationError(404, "We couldn't find an appointment with that reference number.");
  if (a.status !== 'Completed')
    throw new ValidationError(409, 'The survey link is only available for Completed appointments.');
  return { reference: a.reference, ...(await getOrCreate(a.id, apptDays())) };
}

// Ang QR ng opisina ay plain na /survey link na WALANG token.
// Kailangang ilagay ng bisita ang reference number (tingnan ang verifyReference).
export async function linkForOffice() {
  const link = `${baseUrl()}/survey`;
  const qr = await QRCode.toDataURL(link, QR_OPTIONS);
  return { link, qr, expiresAt: null };
}

// ====== 2.1.2 Implement survey access through QR scan (Backend) ======
// 400/404 invalid | 410 expired | 410 used
const TOKEN_FORMAT = /^[A-Za-z0-9_-]{20,64}$/;

const reject = (status, reason, message) => {
  const e = new ValidationError(status, message);
  e.reason = reason;
  return e;
};

async function checkToken(token) {
  const t = String(token ?? '').trim();
  if (!TOKEN_FORMAT.test(t))
    throw reject(400, 'invalid', 'This survey link is not valid. Please scan the QR code again.');

  const row = await Link.findForAccess(t);
  if (!row)
    throw reject(404, 'invalid', 'This survey link is not valid. Please scan the QR code again.');
  if (row.used_at)
    throw reject(410, 'used', 'This survey link has already been used. Thank you for your feedback!');
  if (Number(row.is_expired))
    throw reject(410, 'expired', 'This survey link has expired. Please ask the office for a new QR code.');
  return row;
}

// Ibinabalik ang detalye para mabuksan ang survey (service availed at date)
export async function resolveSurveyLink(token) {
  const row = await checkToken(token);
  return {
    valid: true,
    type: row.appointment_id == null ? 'office' : 'appointment',
    reference: row.reference || null,
    service: row.service_name || null,
    date: row.appointment_date || null,
    expiresAt: row.expires_at,
  };
}

export const RESPONSE_TYPE = { WALK_IN: 'Walk-in', ONLINE: 'Online Appointment' };
export const ONLINE_REFERENCE_FORMAT = /^TOB-\d{4}-[0-9A-Z]{4,12}$/;
const responseTypeFor = (row) =>
  row.appointment_id == null ? RESPONSE_TYPE.WALK_IN : RESPONSE_TYPE.ONLINE;


export async function consumeSurveyLink(token) {
  const row = await checkToken(token);
  const changed = await Link.markUsed(row.token);
  if (!changed)
    throw reject(410, 'used', 'This survey link has already been used. Thank you for your feedback!');
  const release = async () => { await Link.releaseUsed(row.token); };
  return { release, type: responseTypeFor(row) };
}

// ====== Survey gate: reference number bago makasagot ======
// Default na reference number para sa mga walk-in (palitan sa Backend/.env: WALKIN_REFERENCE)
const walkInReference = () => String(process.env.WALKIN_REFERENCE || 'TOB-WALKIN').trim().toUpperCase();
const WALKIN_HOURS_DAYS = 1; // ang walk-in token ay valid ng 1 araw at isang beses lang magagamit

export const isWalkInReference = (input) => String(input ?? '').trim().toUpperCase() === walkInReference();

// 400 invalid | 404 not_found | 409 not_completed | 410 used
export async function verifyReference(input) {
  const ref = String(input ?? '').trim().toUpperCase();
  if (!ref || ref.length > 40 || !/^[A-Z0-9-]+$/.test(ref))
    throw reject(400, 'invalid', 'Please enter a valid reference number.');

  // Walk-in: ang default reference number ng opisina
  if (ref === walkInReference()) {
    const token = newToken();
    await Link.insertLink(token, null, WALKIN_HOURS_DAYS);
    return { token, type: RESPONSE_TYPE.WALK_IN };
  }

  // Online: kailangang may format na TOB-YYYY-XXXX
  if (!ONLINE_REFERENCE_FORMAT.test(ref))
    throw reject(400, 'invalid', 'Please enter a valid reference number, e.g. TOB-2026-0009.');

  const a = await Appt.findByReference(ref);
  if (!a)
    throw reject(404, 'not_found', "We couldn't find an appointment with that reference number. Please check it and try again.");
  if (a.status !== 'Completed')
    throw reject(409, 'not_completed', 'The survey is only available once your appointment has been marked as Completed by the office.');
  if (await Link.hasUsedLink(a.id))
    throw reject(410, 'used', 'A survey has already been submitted for this appointment. Thank you for your feedback!');

  const row = await activeRow(a.id, apptDays());
  return { token: row.token, type: RESPONSE_TYPE.ONLINE, reference: a.reference };
}