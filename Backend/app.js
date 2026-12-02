import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import { pool } from './Config/db.js';
import appointmentRoute from './Routes/appointmentRoute.js';
import adminRoute from './Routes/adminRoute.js';
import surveySubmissionRoute from './Routes/surveySubmissionRoute.js';
import surveyResponseRoute from './Routes/surveyResponseRoute.js';
import surveyLinkRoute from './Routes/surveyLinkRoute.js';
import { describeDbError } from './Utils/dbError.js';
import analyticsRoute from './Routes/analyticsRoute.js';
import surveyAnalyticsRoute from './Routes/surveyAnalyticsRoute.js';
import surveyAccessRoute from './Routes/surveyAccessRoute.js';
import surveyResultRoute from './Routes/surveyResultRoute.js';
import surveySuggestionRoute from './Routes/surveySuggestionRoute.js';

const REQUIRED_TABLES = [
  'services', 'blocked_dates', 'appointments', 'appointment_history', 'admins', 'survey_responses', 'survey_links', 'rate_limits'
];


if (!process.env.JWT_SECRET) {
  console.error('\n[ERROR] JWT_SECRET is missing in Backend/.env. Add it and restart.\n');
  process.exit(1);
}

const app = express();
const port = process.env.PORT || 3001;
const isProduction = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

// Para tama ang req.ip (ginagamit ng rate limiting). Sa Vercel, ang platform mismo ang
// naglalagay ng X-Forwarded-For, kaya isang proxy hop ang pinagkakatiwalaan. Sa local na
// walang proxy, hindi pinagkakatiwalaan ang header (hindi ito mapepeke ng client).
const trustProxy = process.env.TRUST_PROXY ?? (process.env.VERCEL ? '1' : '');
if (trustProxy) app.set('trust proxy', /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy);
app.disable('x-powered-by');

// Pinapayagan ang localhost, private LAN origins in development, at CORS_ORIGIN.
const allowedOrigins = (process.env.CORS_ORIGIN || process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);
const localOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

function isPrivateLanOrigin(origin) {
  let hostname;
  try {
    const url = new URL(origin);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
    hostname = url.hostname;
  } catch {
    return false;
  }

  const octets = hostname.split('.');
  if (octets.length !== 4 || octets.some((part) => !/^\d{1,3}$/.test(part) || Number(part) > 255)) {
    return false;
  }

  const [first, second] = octets.map(Number);
  return first === 10 || (first === 192 && second === 168) ||
    (first === 172 && second >= 16 && second <= 31);
}

app.use(cors({
  origin(origin, callback) {
    const isDevelopmentLan = !isProduction && isPrivateLanOrigin(origin || '');
    callback(null, !origin || allowedOrigins.includes(origin) || localOrigin.test(origin) || isDevelopmentLan);
  },
}));
app.use(express.json({ limit: '100kb' }));

app.get('/', (_req, res) => {
  res.json({ message: 'Tourism System Balayan API is running.' });
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', message: 'Backend is running.' });
});

async function checkDatabase() {
  await pool.query('SELECT 1');
  const [tables] = await pool.query('SHOW TABLES');
  const names = tables.map((row) => Object.values(row)[0].toLowerCase());
  const missingTables = REQUIRED_TABLES.filter((name) => !names.includes(name));
  let activeAdminAccounts = 0;
  if (names.includes('admins')) {
    [[{ c: activeAdminAccounts }]] = await pool.query('SELECT COUNT(*) AS c FROM admins WHERE active=1');
  }
  return { missingTables, activeAdminAccounts };
}

// Subukan sa browser: http://localhost:3001/api/health/db
app.get('/api/health/db', async (_req, res) => {
  try {
    const { missingTables, activeAdminAccounts } = await checkDatabase();
    // Sa production, status lang ang ipinapakita (walang database name o bilang ng admin)
    if (isProduction) return res.json({ status: missingTables.length ? 'incomplete' : 'ok' });
    res.json({
      status: missingTables.length ? 'incomplete' : 'ok',
      database: process.env.DB_NAME || 'visit_balayan',
      missingTables,
      activeAdminAccounts,
      hint: missingTables.length
        ? 'Run "npm run setup" in the Backend folder.'
        : activeAdminAccounts ? undefined : 'No admin account yet. Run: node createAdmin.js <username> <password> Admin "<Full Name>"',
    });
  } catch (e) {
    console.error(e);
    const known = describeDbError(e);
    res.status(known?.status || 500).json({
      status: 'error',
      message: isProduction ? 'Database unavailable.' : known?.message || e.message,
    });
  }
});

app.use('/api', appointmentRoute);
app.use('/api/admin', adminRoute);
app.use('/api/admin/analytics', analyticsRoute);
app.use('/api/survey/access', surveyAccessRoute);
app.use('/api/survey', surveySubmissionRoute);          // 2.2.1 submit
app.use('/api/survey-responses', surveyResponseRoute);  // 2.2.2 manage
app.use('/api/admin/survey-links', surveyLinkRoute);    // 2.1.1 QR
app.use('/api/admin/analytics', surveyAnalyticsRoute);
app.use('/api/admin/analytics', surveyResultRoute);       // 3.2.2 survey result charts
app.use('/api/admin/analytics', surveySuggestionRoute);   // 3.2.3 client suggestions

app.use('/api', (_req, res) => {
  res.status(404).json({ message: 'API route not found.', error: 'API route not found.' });
});

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Request is too large.', error: 'Request is too large.' });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid request body.', error: 'Invalid request body.' });
  }
  console.error(err);
  res.status(500).json({ message: 'Internal server error.', error: 'Internal server error.' });
});

// On Vercel the platform runs the app itself (serverless), so we only export it.
if (!process.env.VERCEL) app.listen(port, async () => {
  console.log(`Listening on port ${port}`);
  try {
    const { missingTables, activeAdminAccounts } = await checkDatabase();
    console.log(`Database connected (${process.env.DB_NAME || 'visit_balayan'}).`);
    if (missingTables.length) console.warn(`[WARNING] Missing tables: ${missingTables.join(', ')}. Run "npm run setup".`);
    else if (!activeAdminAccounts) console.warn('[WARNING] No admin account yet. Run: node createAdmin.js <username> <password> Admin "<Full Name>"');
  } catch (e) {
    console.error(`[WARNING] ${describeDbError(e)?.message || e.message}`);
  }
});

export default app;