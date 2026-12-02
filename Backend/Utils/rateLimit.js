// Rate limiting na naka-save sa database (table: rate_limits), kaya gumagana
// kahit sa serverless (Vercel) kung saan walang shared memory ang bawat request.
import { pool } from '../Config/db.js';
import ValidationError from './ValidationError.js';

let warned = false;
const failOpen = (e) => {
  // Kung wala pa ang table (hindi pa na-run ang "npm run setup"), huwag harangin ang user.
  if (e?.code !== 'ER_NO_SUCH_TABLE') throw e;
  if (!warned) {
    console.warn('[WARNING] rate_limits table is missing. Run "npm run setup" to enable rate limiting.');
    warned = true;
  }
  return null;
};

// Ilang beses nang tumama ang key sa kasalukuyang window (0 kung wala o expired)
export async function hits(key) {
  try {
    const [[row]] = await pool.query(
      'SELECT hits FROM rate_limits WHERE k = ? AND reset_at > NOW()',
      [key]
    );
    return row ? Number(row.hits) : 0;
  } catch (e) {
    return failOpen(e) ?? 0;
  }
}

export const isLimited = async (key, max) => (await hits(key)) >= max;

// Magdagdag ng isang hit; magsisimula ng bagong window kapag expired na ang luma
export async function hit(key, windowSeconds) {
  try {
    await pool.query(
      `INSERT INTO rate_limits (k, hits, reset_at)
       VALUES (?, 1, DATE_ADD(NOW(), INTERVAL ? SECOND))
       ON DUPLICATE KEY UPDATE
         hits = IF(reset_at <= NOW(), 1, hits + 1),
         reset_at = IF(reset_at <= NOW(), VALUES(reset_at), reset_at)`,
      [key, windowSeconds]
    );
    // Paminsan-minsang paglilinis ng mga expired na row
    if (Math.random() < 0.02) await pool.query('DELETE FROM rate_limits WHERE reset_at <= NOW()');
  } catch (e) {
    failOpen(e);
  }
}

export async function clear(key) {
  try {
    await pool.query('DELETE FROM rate_limits WHERE k = ?', [key]);
  } catch (e) {
    failOpen(e);
  }
}

// IP ng client. Umaasa sa "trust proxy" setting ng Express (tingnan ang app.js),
// kaya hindi na mapepeke ng client ang X-Forwarded-For.
export const clientIp = (req) => req.ip || req.socket?.remoteAddress || 'unknown';

export const tooMany = (message) => {
  const e = new ValidationError(429, message);
  e.reason = 'rate_limited';
  return e;
};
