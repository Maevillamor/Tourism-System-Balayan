import * as S from '../Services/surveyLinkService.js';
import { clientIp, hit, isLimited } from '../Utils/rateLimit.js';

const fail = (res, e) => {
  if (!e.statusCode) console.error(e);
  res.status(e.statusCode || 500).json({ message: e.statusCode ? e.message : 'Something went wrong.' });
};

export const forAppointment = async (req, res) => {
  try { res.json(await S.linkForAppointment(req.params.reference)); } catch (e) { fail(res, e); }
};

export const forOffice = async (_req, res) => {
  try { res.json(await S.linkForOffice()); } catch (e) { fail(res, e); }
};

// 2.1.2 Public: resolve ang scanned QR link (walang login)
export const resolve = async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    res.json(await S.resolveSurveyLink(req.params.token));
  } catch (e) {
    if (!e.statusCode) console.error(e);
    res.status(e.statusCode || 500).json({
      valid: false,
      reason: e.reason || 'error',
      message: e.statusCode ? e.message : 'Something went wrong.',
    });
  }
};

// ====== Survey gate: reference number bago makasagot ======
// Naka-save sa database ang bilang (gumagana sa serverless) at req.ip ang gamit,
// kaya hindi na ito malulusutan ng pinekeng X-Forwarded-For.
const FAILS = { max: 10, window: 10 * 60 };      // maling reference number
const WALKINS = { max: 10, window: 60 * 60 };    // walk-in survey tokens bawat IP

export const verify = async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const ip = clientIp(req);
  const failKey = `survey-verify:${ip}`;
  const reject = (status, reason, message) => res.status(status).json({ valid: false, reason, message });

  try {
    if (await isLimited(failKey, FAILS.max))
      return reject(429, 'rate_limited', 'Too many attempts. Please wait a few minutes and try again.');

    const walkInKey = `survey-walkin:${ip}`;
    const isWalkIn = S.isWalkInReference(req.body?.reference);
    if (isWalkIn && (await isLimited(walkInKey, WALKINS.max)))
      return reject(429, 'rate_limited', 'Too many walk-in surveys from this network. Please ask the office for help.');

    const result = await S.verifyReference(req.body?.reference);
    if (isWalkIn) await hit(walkInKey, WALKINS.window);
    res.json(result);
  } catch (e) {
    if (!e.statusCode) console.error(e);
    else if (e.statusCode !== 410) await hit(failKey, FAILS.window).catch(() => {});
    reject(e.statusCode || 500, e.reason || 'error', e.statusCode ? e.message : 'Something went wrong.');
  }
};
