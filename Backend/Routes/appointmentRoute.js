// Public (no login) routes used by the client booking site.
import { Router } from 'express';
import * as C from '../Controllers/appointmentController.js';

const router = Router();
// [Breakdown 1.1.1] Implement appointment request submission
// Backend: list active services for the "Book an Appointment" service dropdown (also used by 1.1.2)
router.get('/services', C.getServices);
// Earliest open slot per active service (home page "Next opening")
router.get('/openings', C.getOpenings);
// [Breakdown 1.1.2] Implement appointment availability checking
// Backend: per-day status (available / full / closed) for one service and month
router.get('/availability', C.getAvailability);
// [Breakdown 1.1.2] Implement appointment availability checking
// Backend: time slots with remaining capacity for one service and date
router.get('/slots', C.getSlots);
// [Breakdown 1.1.1] Implement appointment request submission
// Backend: submit an appointment request; returns the generated reference number
router.post('/appointments', C.createAppointment);
// [Breakdown 1.1.3] Implement appointment status tracking, rescheduling, and cancellation
// Backend: look up an appointment and its status history by reference number
router.get('/appointments/:reference', C.getAppointment);
// [Breakdown 1.1.3] Implement appointment status tracking, rescheduling, and cancellation
// Backend: client reschedules (only while allowed by the change-cutoff rule)
router.patch('/appointments/:reference/reschedule', C.rescheduleAppointment);
// [Breakdown 1.1.3] Implement appointment status tracking, rescheduling, and cancellation
// Backend: client cancels with a reason (only while allowed by the change-cutoff rule)
router.patch('/appointments/:reference/cancel', C.cancelAppointment);

export default router;
