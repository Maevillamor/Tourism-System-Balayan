// Personnel status changes: review (1.2.2) and schedule monitoring (1.2.3).
import * as M from '../Models/appointmentModel.js';
import ValidationError from '../Utils/ValidationError.js';
import { parseReference } from './appointmentService.js';

const REVIEWABLE_STATUSES = ['Pending', 'Rescheduled'];
const ATTENDANCE = ['Arrived', 'Late', 'No-show'];

// Kinukuha at nilo-lock ang appointment; 404 kung wala
async function lockOrFail(conn, ref) {
  const a = await M.lockByReference(conn, ref);
  if (!a) throw new ValidationError(404, 'Appointment not found.');
  return a;
}

// [Breakdown 1.2.2] Pending or Rescheduled -> Confirmed
export async function confirmAppointment(reference) {
  const ref = parseReference(reference);
  let wasRescheduled = false;

  await M.withTransaction(async (conn) => {
    const a = await lockOrFail(conn, ref);
    if (!REVIEWABLE_STATUSES.includes(a.status))
      throw new ValidationError(409, `Only Pending or Rescheduled appointments can be confirmed. Current status: ${a.status}.`);

    wasRescheduled = a.status === 'Rescheduled';
    await M.updateStatus(conn, a.id, 'Confirmed');
    await M.addHistory(conn, {
      appointmentId: a.id,
      status: 'Confirmed',
      title: wasRescheduled ? 'Rescheduled appointment confirmed' : 'Appointment confirmed',
      remarks: wasRescheduled
        ? 'New schedule confirmed by the Tourism Office.'
        : 'Appointment confirmed by the Tourism Office.',
      actor: 'Tourism Office',
    });
  });

  return {
    reference: ref,
    status: 'Confirmed',
    message: wasRescheduled ? 'New schedule confirmed successfully.' : 'Appointment confirmed successfully.',
  };
}

// [Breakdown 1.2.2] Pending or Rescheduled -> Declined; remarks are required and shown to the client
export async function declineAppointment(reference, body = {}) {
  const ref = parseReference(reference);
  const remarks = String(body.remarks || '').trim().slice(0, 500);
  if (!remarks)
    throw new ValidationError(400, 'Please provide a reason for declining.', { remarks: 'Remarks are required.' });

  await M.withTransaction(async (conn) => {
    const a = await lockOrFail(conn, ref);
    if (!REVIEWABLE_STATUSES.includes(a.status))
      throw new ValidationError(409, `Only Pending or Rescheduled appointments can be declined. Current status: ${a.status}.`);

    await M.updateStatus(conn, a.id, 'Declined');
    await M.addHistory(conn, {
      appointmentId: a.id,
      status: 'Declined',
      title: a.status === 'Rescheduled' ? 'Rescheduled appointment declined' : 'Appointment declined',
      remarks,
      actor: 'Tourism Office',
    });
  });

  return { reference: ref, status: 'Declined', message: 'Appointment declined successfully.' };
}

// [Breakdown 1.2.3] Confirmed -> Completed or No-show
export async function updateAppointmentOutcome(reference, outcome) {
  const ref = parseReference(reference);
  if (!['Completed', 'No-show'].includes(outcome)) throw new ValidationError(400, 'Invalid appointment outcome.');

  await M.withTransaction(async (conn) => {
    const a = await lockOrFail(conn, ref);
    if (a.status !== 'Confirmed')
      throw new ValidationError(409, `Only Confirmed appointments can be marked as an outcome. Current status: ${a.status}.`);

    await M.updateStatus(conn, a.id, outcome);
    await M.addHistory(conn, {
      appointmentId: a.id,
      status: outcome,
      title: outcome === 'Completed' ? 'Appointment completed' : 'Appointment marked as no-show',
      remarks: outcome === 'Completed'
        ? 'Appointment marked as completed by the Tourism Office.'
        : 'Visitor did not attend the scheduled appointment.',
      actor: 'Tourism Office',
    });
  });

  return {
    reference: ref,
    status: outcome,
    message: outcome === 'Completed'
      ? 'Appointment marked as completed successfully.'
      : 'Appointment marked as no-show successfully.',
  };
}

// [Breakdown 1.2.3] Attendance for a Confirmed appointment (Arrived/Late -> Completed, No-show -> No-show).
// Pending requests must be reviewed (confirmed) first, so attendance can't skip approval.
export async function recordAttendance(reference, attendance) {
  const ref = parseReference(reference);
  if (!ATTENDANCE.includes(attendance)) throw new ValidationError(400, 'Choose Arrived, Late or No-show.');
  const newStatus = attendance === 'No-show' ? 'No-show' : 'Completed';

  await M.withTransaction(async (conn) => {
    const a = await lockOrFail(conn, ref);
    if (a.status !== 'Confirmed')
      throw new ValidationError(409, `Only Confirmed appointments can be marked. Current status: ${a.status}. Review the request first.`);
    if (await M.getAttendance(conn, a.id))
      throw new ValidationError(409, 'Attendance was already recorded for this appointment.');

    await M.setAttendance(conn, a.id, attendance);
    await M.updateStatus(conn, a.id, newStatus);
    await M.addHistory(conn, {
      appointmentId: a.id,
      status: newStatus,
      title: { Arrived: 'Visitor arrived', Late: 'Visitor arrived late', 'No-show': 'Appointment marked as no-show' }[attendance],
      remarks: `Attendance recorded as ${attendance}.`,
      actor: 'Tourism Office',
    });
  });

  return { reference: ref, attendance, status: newStatus, message: `Attendance recorded: ${attendance}.` };
}
