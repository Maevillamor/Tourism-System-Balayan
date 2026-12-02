// Personnel controllers. Auth -> authService; services -> serviceService; appointment status changes -> appointmentService.

import * as Auth from '../Services/authService.js';
import * as Service from '../Services/serviceService.js';
import * as Appointment from '../Models/appointmentModel.js';
import * as AppointmentService from '../Services/appointmentService.js';

const fail = (res, e) => {
  if (!e.status) console.error(e);

  res.status(e.status || 500).json({
    message: e.status ? e.message : 'Something went wrong.',
    errors: e.errors
  });
};

// ================= ADMIN AUTHENTICATION =================

// [Breakdown 1.3.1] Implement personnel authentication and role-based access
// Backend: personnel login handler
export const login = async (req, res) => {
  try {
    res.json(await Auth.login(req.body.username, req.body.password));
  } catch (e) {
    fail(res, e);
  }
};

export const verifyServicesAccess = async (req, res) => {
  try {
    res.json({
      token: await Auth.createServicesAccessToken(req.body?.password, req.admin),
    });
  } catch (e) {
    fail(res, e);
  }
};

// [Breakdown 1.3.1] Implement personnel authentication and role-based access
// Backend: returns the logged-in personnel from the verified token
export const me = (req, res) => res.json({ admin: req.admin });

// ================= SERVICE MANAGEMENT =================

// [Breakdown 1.2.1] Implement service and availability setup
// Backend: list services
// Get all services, including inactive
export const getAllServices = async (_req, res) => {
  try {
    res.json(await Service.listAllServices());
  } catch (e) {
    fail(res, e);
  }
};

// [Breakdown 1.2.1] Implement service and availability setup
// Backend: create service
// Add a new service
export const createService = async (req, res) => {
  try {
    const service = await Service.createService(req.body);
    res.status(201).json({
      message: 'Service created successfully.',
      service
    });
  } catch (e) {
    fail(res, e);
  }
};

// [Breakdown 1.2.1] Implement service and availability setup
// Backend: update service
// Update service details
export const updateService = async (req, res) => {
  try {
    const service = await Service.updateService(
      req.params.id,
      req.body
    );

    res.json({
      message: 'Service updated successfully.',
      service
    });
  } catch (e) {
    fail(res, e);
  }
};

// [Breakdown 1.2.1] Implement service and availability setup
// Backend: deactivate / reactivate service
// TODO [Breakdown 1.2.1]: warn (or block) when deactivating a service that still has upcoming Pending/Confirmed appointments.
// Activate or deactivate a service
export const changeServiceStatus = async (req, res) => {
  try {
    const service = await Service.changeServiceStatus(
      req.params.id,
      req.body.active
    );

    res.json({
      message: 'Service status updated successfully.',
      service
    });
  } catch (e) {
    fail(res, e);
  }
};

// ================= BLOCKED DATE MANAGEMENT =================

// [Breakdown 1.2.1] Implement service and availability setup
// Backend: list blocked dates
// Get blocked dates
export const getBlockedDates = async (req, res) => {
  try {
    res.json(
      await Service.listBlockedDates(req.query.serviceId)
    );
  } catch (e) {
    fail(res, e);
  }
};

// [Breakdown 1.2.1] Implement service and availability setup
// Backend: create blocked date
// Add a blocked date
export const createBlockedDate = async (req, res) => {
  try {
    const blockedDate = await Service.createBlockedDate(req.body);

    res.status(201).json({
      message: 'Blocked date added successfully.',
      blockedDate
    });
  } catch (e) {
    fail(res, e);
  }
};

export const createBlockedDatesForAllServices = async (req, res) => {
  try {
    const result = await Service.createBlockedDatesForAllServices(req.body);

    res.status(201).json({
      message: 'Blocked date added for all services.',
      count: result.count,
    });
  } catch (e) {
    fail(res, e);
  }
};

// [Breakdown 1.2.1] Implement service and availability setup
// Backend: remove blocked date
// Delete a blocked date
export const deleteBlockedDate = async (req, res) => {
  try {
    const result = await Service.removeBlockedDate(req.params.id);
    res.json(result);
  } catch (e) {
    fail(res, e);
  }
};

// ================= APPOINTMENT MANAGEMENT =================

// [Breakdown 1.2.2] Implement appointment review, approval, and confirmation
// Backend: list appointment requests (status/date filters)
// [Breakdown 1.2.3] Implement appointment schedule monitoring
// Backend: also used by the schedule views
export const getAppointments = async (req, res) => {
  try {
    const appointments = await Appointment.listAppointments({
      status: req.query.status,
      date: req.query.date,
    });

    res.json(appointments);
  } catch (e) {
    fail(res, e);
  }
};


// [Breakdown 1.2.2] Implement appointment review, approval, and confirmation
// Backend: confirm request
// TODO [Breakdown 1.2.2]: pass req.admin (id/name) into the service so each status change records WHICH personnel made it, not just "Tourism Office".
export const confirmAppointment = async (req, res) => {
  try {
    const result = await AppointmentService.confirmAppointment(
      req.params.reference
    );

    res.json(result);
  } catch (e) {
    fail(res, e);
  }
};

// [Breakdown 1.2.2] Implement appointment review, approval, and confirmation
// Backend: decline request with required remarks
// TODO [Breakdown 1.2.2]: also record the acting personnel (req.admin) here.
export const declineAppointment = async (req, res) => {
  try {
    const result = await AppointmentService.declineAppointment(
      req.params.reference,
      req.body
    );

    res.json(result);
  } catch (e) {
    fail(res, e);
  }
};

// [Breakdown 1.2.3] Implement appointment schedule monitoring
// Backend: mark appointment as Completed / No-show
// UPDATE APPOINTMENT OUTCOME
export const updateAppointmentOutcome = async (req, res) => {
  try {
    const result = await AppointmentService.updateAppointmentOutcome(
      req.params.reference,
      req.body.outcome
    );
    res.json(result);
  } catch (e) {
    fail(res, e);
  }
};

export const recordAttendance = async (req, res) => {
  try {
    const result = await AppointmentService.recordAttendance(
      req.params.reference,
      req.body.attendance
    );
    res.json(result);
  } catch (e) {
    fail(res, e);
  }
};
