// TLS para sa hosted MySQL (TiDB Cloud, Aiven, atbp.). DB_SSL=true para i-on.
// Vine-verify ang certificate ng server gamit ang system CAs; DB_SSL_VERIFY=false
// lang kung self-signed ang CA ng host (hindi na ma-verify kung sino ang kausap).
export const dbSsl = () =>
  process.env.DB_SSL === 'true'
    ? { minVersion: 'TLSv1.2', rejectUnauthorized: process.env.DB_SSL_VERIFY !== 'false' }
    : undefined;
