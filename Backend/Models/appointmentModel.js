// Models: SQL queries lang. Walang business rules dito.
import { pool } from '../Config/db.js';

// [Breakdown 1.1.2] Implement appointment availability checking
// Backend: statuses that occupy a slot; capacity counts only these
const ACTIVE = "('Pending','Confirmed','Rescheduled')"; // statuses na umookupa ng slot

// [Breakdown 1.1.1] Implement appointment request submission
// Backend: services shown in the booking form
// Kasama ang oras at araw para maipakita ng booking form ang tamang schedule
export const getActiveServices = async () =>
  (await pool.query(
    `SELECT id, name, operating_days, open_time, close_time, slot_minutes, break_start, break_end
       FROM services WHERE active=1 ORDER BY id`
  ))[0];

export const getActiveServicesFull = async () =>
  (await pool.query('SELECT * FROM services WHERE active=1 ORDER BY id'))[0];

export const findService = async (id, db = pool) =>
  (await db.query('SELECT * FROM services WHERE id=? AND active=1', [id]))[0][0];

export const lockService = async (conn, id) =>
  (await conn.query('SELECT * FROM services WHERE id=? AND active=1 FOR UPDATE', [id]))[0][0];

// [Breakdown 1.1.2] Implement appointment availability checking
// Backend: blocked dates for a service
// Optional na range para hindi kunin ang lahat ng blocked dates ng serbisyo
export const blockedDates = async (serviceId, db = pool, range = null) => {
  const sql = range
    ? 'SELECT date FROM blocked_dates WHERE service_id=? AND date BETWEEN ? AND ?'
    : 'SELECT date FROM blocked_dates WHERE service_id=?';
  const params = range ? [serviceId, range.from, range.to] : [serviceId];
  return (await db.query(sql, params))[0].map((r) => r.date);
};

// [Breakdown 1.1.2] Implement appointment availability checking
// Backend: booked counts per slot for a month (calendar)
// BETWEEN (hindi LIKE) para magamit ang idx_slot index sa DATE column
export const usedByMonth = async (serviceId, from, to) =>
  (await pool.query(
    `SELECT date, time, COUNT(*) c FROM appointments
     WHERE service_id=? AND date BETWEEN ? AND ? AND status IN ${ACTIVE} GROUP BY date, time`,
    [serviceId, from, to]
  ))[0];

// [Breakdown 1.1.2] Implement appointment availability checking
// Backend: booked counts per slot for one day
export const usedByDate = async (serviceId, date) =>
  (await pool.query(
    `SELECT time, COUNT(*) c FROM appointments
     WHERE service_id=? AND date=? AND status IN ${ACTIVE} GROUP BY time`,
    [serviceId, date]
  ))[0];

// [Breakdown 1.1.2] Implement appointment availability checking
// Backend: capacity check used inside the booking transaction
export const countSlot = async (conn, serviceId, date, time) =>
  (await conn.query(
    `SELECT COUNT(*) c FROM appointments WHERE service_id=? AND date=? AND time=? AND status IN ${ACTIVE}`,
    [serviceId, date, time]
  ))[0][0].c;

// Reference numbers: sunod-sunod na TOB-<year>-0001, 0002, ... (isang counter bawat taon).
// Ginagawa ang table kapag kailangan para hindi na kailangang patakbuhin ulit ang setupDatabase.
let counterTable = null;
export const ensureReferenceCounters = () => {
  counterTable ??= pool.query(
    `CREATE TABLE IF NOT EXISTS reference_counters (
       ref_year SMALLINT PRIMARY KEY,
       last_number INT NOT NULL DEFAULT 0
     )`
  ).catch((e) => { counterTable = null; throw e; });
  return counterTable;
};

// Susunod na numero para sa taon. Naka-lock ang counter row hanggang mag-commit ang booking,
// kaya hindi magkakapareho ang numero kahit sabay-sabay ang mag-book, at walang nilalaktawan
// kapag na-rollback ang booking.
export const nextReferenceNumber = async (conn, year) => {
  const [found] = await conn.query('SELECT ref_year FROM reference_counters WHERE ref_year = ?', [year]);
  if (!found.length) {
    // Unang gamit sa taong ito: magsimula sa pinakamataas na numerong reference na meron na
    await conn.query(
      `INSERT IGNORE INTO reference_counters (ref_year, last_number)
       SELECT ?, COALESCE(MAX(CAST(SUBSTRING(reference, 10) AS UNSIGNED)), 0)
         FROM appointments WHERE reference REGEXP ?`,
      [year, `^TOB-${year}-[0-9]+$`]
    );
  }
  await conn.query(
    'UPDATE reference_counters SET last_number = LAST_INSERT_ID(last_number + 1) WHERE ref_year = ?',
    [year]
  );
  const [[row]] = await conn.query('SELECT LAST_INSERT_ID() AS n');
  return Number(row.n);
};

// [Breakdown 1.1.1] Implement appointment request submission
// Backend: save a new request (status defaults to Pending)
export const insertAppointment = async (conn, a) =>
  (await conn.query(
    `INSERT INTO appointments (reference, visitor_type, service_id, date, time, purpose, full_name, email, mobile)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [a.reference, a.visitorType, a.serviceId, a.date, a.time, a.purpose, a.fullName, a.email, a.mobile]
  ))[0].insertId;

// ---- 1.1.3: tracking, reschedule, cancel, status history ----
const SELECT_APPT = `SELECT a.id, a.reference, a.visitor_type, a.service_id, s.name AS service_name,
  a.date, a.time, a.purpose, a.full_name, a.email, a.mobile, a.status, a.created_at
  FROM appointments a JOIN services s ON s.id = a.service_id WHERE a.reference=?`;

export const findByReference = async (reference, db = pool) =>
  (await db.query(SELECT_APPT, [reference]))[0][0];

export const lockByReference = async (conn, reference) =>
  (await conn.query(`${SELECT_APPT} FOR UPDATE`, [reference]))[0][0];

export const getHistory = async (appointmentId) =>
  (await pool.query(
    `SELECT status, title, remarks, actor, created_at FROM appointment_history
     WHERE appointment_id=? ORDER BY id DESC`,
    [appointmentId]
  ))[0];

export const addHistory = (conn, h) =>
  conn.query(
    `INSERT INTO appointment_history (appointment_id, status, title, remarks, actor) VALUES (?,?,?,?,?)`,
    [h.appointmentId, h.status, h.title, h.remarks || null, h.actor]
  );

export const updateSchedule = (conn, id, date, time, status) =>
  conn.query('UPDATE appointments SET date=?, time=?, status=? WHERE id=?', [date, time, status, id]);

export const updateStatus = (conn, id, status) =>
  conn.query('UPDATE appointments SET status=? WHERE id=?', [status, id]);

export async function withTransaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

// ---- ADMIN: appointment management ----
// [Breakdown 1.2.2] Implement appointment review, approval, and confirmation
// Backend: personnel list with status/date filters
// [Breakdown 1.2.3] Implement appointment schedule monitoring
// Backend: source data for the schedule views
export const getAttendance = async (conn, id) =>
  (await conn.query('SELECT attendance FROM appointments WHERE id=? FOR UPDATE', [id]))[0][0]?.attendance || null;

export const setAttendance = (conn, id, attendance) =>
  conn.query('UPDATE appointments SET attendance=?, attendance_at=NOW() WHERE id=?', [attendance, id]);

// Read-only na ito: ang pag-ayos ng lumang reference numbers at ang attendance
// columns ay nasa setupDatabase.js na (dati ay UPDATE/ALTER sa bawat GET).
// Filters: status (isa o comma list), date, from, to, serviceId
export const listAppointments = async (filters = {}) => {
  const where = [];
  const params = [];

  const statuses = String(filters.status || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (statuses.length) { where.push('a.status IN (?)'); params.push(statuses); }
  if (filters.date) { where.push('a.date = ?'); params.push(filters.date); }
  if (filters.from) { where.push('a.date >= ?'); params.push(filters.from); }
  if (filters.to) { where.push('a.date <= ?'); params.push(filters.to); }
  if (filters.serviceId) { where.push('a.service_id = ?'); params.push(filters.serviceId); }

  const [rows] = await pool.query(
    `SELECT a.id, a.reference, a.visitor_type, a.service_id, s.name AS service_name,
            a.date, a.time, a.purpose, a.full_name, a.email, a.mobile, a.status,
            a.created_at, a.attendance, a.attendance_at, s.capacity AS slot_capacity,
            (SELECT COUNT(*) FROM appointments b
              WHERE b.service_id = a.service_id AND b.date = a.date
                AND b.time = a.time AND b.status IN ${ACTIVE}) AS slot_booked
       FROM appointments a
       JOIN services s ON s.id = a.service_id
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY a.created_at DESC`,
    params
  );
  return rows;
};
