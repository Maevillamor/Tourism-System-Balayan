// Personnel routes (mounted at /api/admin). Role rules:
//   Admin        -> services, availability, blocked dates, appointments
//   Admin, Staff -> appointments and schedule only
// NOTE: the roles above are as implemented; final roles are still to be confirmed with the client (see 1.3.1).

import { Router } from 'express';
import * as C from '../Controllers/adminController.js';
import {
  requireAuth,
  requireRole,
  requireServicesAccess
} from '../Middleware/auth.js';

const router = Router();

// ================= ADMIN AUTHENTICATION =================

// [Breakdown 1.3.1] Implement personnel authentication and role-based access
// Backend: personnel login (public); returns a signed JWT
// Login - public route
router.post('/login', C.login);

// [Breakdown 1.3.1] Implement personnel authentication and role-based access
// Backend: session check used by the admin app on page load
// Get logged-in admin information
router.get('/me', requireAuth, C.me);

// [Breakdown 1.3.1] Implement personnel authentication and role-based access
// Backend: role-based access: requireAuth verifies the token, requireRole limits by role
// Admin-only protection
const adminOnly = [requireAuth, requireRole('Admin')];
const servicesAccessOnly = [requireServicesAccess];

router.post('/services/access', ...adminOnly, C.verifyServicesAccess);

// ================= SERVICE MANAGEMENT =================

// [Breakdown 1.2.1] Implement service and availability setup
// Backend: retrieve services (including inactive) with their availability settings
// Get all services
router.get('/services', ...servicesAccessOnly, C.getAllServices);

// [Breakdown 1.2.1] Implement service and availability setup
// Backend: create a service with validated availability settings
// Add service
router.post('/services', ...servicesAccessOnly, C.createService);

// [Breakdown 1.2.1] Implement service and availability setup
// Backend: update a service and its availability settings
// Update service
router.put('/services/:id', ...servicesAccessOnly, C.updateService);

// [Breakdown 1.2.1] Implement service and availability setup
// Backend: deactivate/reactivate a service (soft delete, nothing is removed)
// Activate or deactivate service
router.patch('/services/:id/status', ...servicesAccessOnly, C.changeServiceStatus);

// ================= BLOCKED DATE MANAGEMENT =================

// [Breakdown 1.2.1] Implement service and availability setup
// Backend: list blocked dates (holidays/closures), optionally per service
// Get blocked dates
router.get('/blocked-dates', ...servicesAccessOnly, C.getBlockedDates);

// [Breakdown 1.2.1] Implement service and availability setup
// Backend: block a date for a service
// Add blocked date
router.post('/blocked-dates/all', ...servicesAccessOnly, C.createBlockedDatesForAllServices);
router.post('/blocked-dates', ...servicesAccessOnly, C.createBlockedDate);

// [Breakdown 1.2.1] Implement service and availability setup
// Backend: unblock a date
// Delete blocked date
router.delete('/blocked-dates/:id', ...servicesAccessOnly, C.deleteBlockedDate);

// ================= APPOINTMENT MANAGEMENT =================

// [Breakdown 1.2.2] Implement appointment review, approval, and confirmation
// Backend: retrieve appointment requests (filters: status, date)
// [Breakdown 1.2.3] Implement appointment schedule monitoring
// Backend: same endpoint feeds the schedule monitoring views
// TODO [Breakdown 1.2.3]: no dedicated endpoint for confirmed appointments grouped by day/week/month; the Schedule page loads all appointments and groups them in the browser.
// TODO [Breakdown 1.2.2]: add a serviceId filter (and pagination) on the server; the service filter is currently applied client-side.
// Admin and Staff can view appointments
router.get(
  '/appointments',
  requireAuth,
  requireRole('Admin', 'Staff'),
  C.getAppointments
);

// [Breakdown 1.2.2] Implement appointment review, approval, and confirmation
// Backend: confirm a Pending request
// Confirm appointment
router.patch(
  '/appointments/:reference/confirm',
  requireAuth,
  requireRole('Admin', 'Staff'),
  C.confirmAppointment
);

// [Breakdown 1.2.2] Implement appointment review, approval, and confirmation
// Backend: decline a Pending request (remarks required)
// TODO [Breakdown 1.2.2]: add PATCH /appointments/:reference/reschedule for personnel (propose a new date/time with remarks); the admin UI button is disabled because this endpoint does not exist.
// Decline appointment
router.patch(
  '/appointments/:reference/decline',
  requireAuth,
  requireRole('Admin', 'Staff'),
  C.declineAppointment
);

// [Breakdown 1.2.3] Implement appointment schedule monitoring
// Backend: mark a Confirmed appointment as Completed or No-show (Admin and Staff only)
router.patch('/appointments/:reference/outcome',
  requireAuth, requireRole('Admin', 'Staff'), C.updateAppointmentOutcome);

router.patch(
  '/appointments/:reference/attendance',
  requireAuth,
  requireRole('Admin', 'Staff'),
  C.recordAttendance
);

export default router;

