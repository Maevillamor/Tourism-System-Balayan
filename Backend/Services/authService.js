import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import * as A from '../Models/adminModel.js';
import ValidationError from '../Utils/ValidationError.js';
import { clear, hit, isLimited, tooMany } from '../Utils/rateLimit.js';

// Limits for wrong passwords (per IP for login, per account for the Services password)
const LOGIN = { max: 10, window: 15 * 60 };
const SERVICES = { max: 5, window: 15 * 60 };

// Para pareho ang tagal ng sagot kahit walang ganoong username (iwas username guessing)
const DUMMY_HASH = bcrypt.hashSync('timing-equalizer', 10);

// [Breakdown 1.3.1] Checks username/password (bcrypt) and issues an 8-hour JWT containing id, role and name
export async function login(username, password, ip = 'unknown') {
  const key = `login:${ip}`;
  if (await isLimited(key, LOGIN.max))
    throw tooMany('Too many failed sign-in attempts. Please wait 15 minutes and try again.');

  const admin = await A.findByUsername(String(username || '').trim());
  const ok = await bcrypt.compare(String(password || ''), admin?.password_hash || DUMMY_HASH);
  if (!admin || !ok) {
    await hit(key, LOGIN.window);
    throw new ValidationError(401, 'Incorrect username or password.');
  }
  await clear(key);

  const token = jwt.sign(
    { id: admin.id, role: admin.role, name: admin.full_name },
    process.env.JWT_SECRET,
    { expiresIn: '8h' }
  );
  return { token, admin: { id: admin.id, fullName: admin.full_name, username: admin.username, role: admin.role } };
}

export async function createServicesAccessToken(password, admin) {
  const passwordHash = process.env.SERVICES_ACCESS_PASSWORD_HASH;
  if (!passwordHash || !/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(passwordHash)) {
    throw new ValidationError(503, 'Services access password is not configured correctly on the server.');
  }
  if (typeof password !== 'string' || password.length < 8) {
    throw new ValidationError(400, 'Services password must be at least 8 characters.');
  }

  const key = `services:${admin.id}`;
  if (await isLimited(key, SERVICES.max))
    throw tooMany('Too many wrong passwords. Please wait 15 minutes and try again.');

  if (!(await bcrypt.compare(password, passwordHash))) {
    await hit(key, SERVICES.window);
    throw new ValidationError(401, 'Incorrect Services & Availability password.');
  }
  await clear(key);

  return jwt.sign(
    { id: admin.id, scope: 'services:manage' },
    process.env.JWT_SECRET,
    { expiresIn: '30m' }
  );
}
