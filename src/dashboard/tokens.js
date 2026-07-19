/**
 * Short-lived HMAC tokens identifying a student on the dashboard without a login.
 * Format: base64url(payload).base64url(hmac-sha256(payload, secret))
 * Payload: { sid: studentId, exp: unixSeconds }
 */
const crypto = require('crypto');
const config = require('../../config/config');

function b64url(buf) {
  return Buffer.from(buf).toString('base64url');
}

function sign(payloadStr) {
  return crypto.createHmac('sha256', config.dashboardTokenSecret).update(payloadStr).digest('base64url');
}

function issueToken(studentId) {
  const exp = Math.floor(Date.now() / 1000) + config.dashboardTokenTtlMinutes * 60;
  const payload = JSON.stringify({ sid: studentId, exp });
  return `${b64url(payload)}.${sign(payload)}`;
}

/** Returns studentId or null if invalid/expired. */
function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const [payloadB64, mac] = token.split('.');
  if (!payloadB64 || !mac) return null;
  let payloadStr;
  try {
    payloadStr = Buffer.from(payloadB64, 'base64url').toString('utf8');
  } catch {
    return null;
  }
  const expected = sign(payloadStr);
  const macBuf = Buffer.from(mac);
  const expectedBuf = Buffer.from(expected);
  if (macBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(macBuf, expectedBuf)) return null;
  let payload;
  try {
    payload = JSON.parse(payloadStr);
  } catch {
    return null;
  }
  if (!payload.sid || !payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
  return payload.sid;
}

module.exports = { issueToken, verifyToken };
