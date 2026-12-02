import jwt from 'jsonwebtoken';
import { findActiveById } from '../Models/adminModel.js';
import { describeDbError } from '../Utils/dbError.js';

// [Breakdown 1.3.1] Personnel authentication and role-based access.
// Verifies the Bearer JWT, then re-checks the account in the database on every request,
// so a deactivated account or a changed role takes effect immediately (not after 8 hours).
async function verify(req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return { status: 401, message: 'Please log in.' };

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return { status: 401, message: 'Your session has expired. Please log in again.' };
  }

  const admin = await findActiveById(payload.id);
  if (!admin) return { status: 401, message: 'This account is no longer active. Please contact the administrator.' };

  req.admin = { ...payload, role: admin.role, name: admin.full_name };
  return null;
}

const guard = (check) => async (req, res, next) => {
  try {
    const problem = (await verify(req)) || check(req);
    if (problem) return res.status(problem.status).json({ message: problem.message });
    next();
  } catch (e) {
    console.error(e);
    const known = describeDbError(e);
    res.status(known?.status || 500).json({ message: known?.message || 'Something went wrong.' });
  }
};

export const requireAuth = guard(() => null);

// Role-based access: returns 403 when the role is not allowed
// TODO [Breakdown 1.3.1]: final role list/permissions are to be confirmed with the client (currently Admin and Staff).
export const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.admin?.role)
    ? next()
    : res.status(403).json({ message: 'You do not have permission to do that.' });

// Services & Availability pages need the short-lived token from POST /admin/services/access
export const requireServicesAccess = guard((req) =>
  req.admin?.scope === 'services:manage' && req.admin.role === 'Admin'
    ? null
    : { status: 403, message: 'Services & Availability verification is required.' }
);
