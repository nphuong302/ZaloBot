/**
 * Zalo webhook signature verification.
 *
 * Documented community formula: X-ZEvent-Signature = "mac=" + sha256(appId + rawBody + timestamp + oaSecretKey)
 * This has NOT been verified against live traffic yet, so verification runs in
 * SOFT mode by default: mismatches are logged (with enough detail to derive the
 * real formula) but requests are allowed through. Set ZALO_SIGNATURE_ENFORCE=1
 * once a live message confirms the formula.
 */
const crypto = require('crypto');
const config = require('../../config/config');

function verify(rawBody, headers, timestamp) {
  const header = headers['x-zevent-signature'] || headers['X-ZEvent-Signature'];
  if (!config.zalo.oaSecretKey) {
    console.warn('[zalo] ZALO_OA_SECRET_KEY not set — skipping signature verification');
    return true;
  }
  if (!header) {
    console.warn('[zalo] no X-ZEvent-Signature header on webhook request');
    return !isEnforced();
  }

  const received = String(header).replace(/^mac=/, '');
  const computed = crypto
    .createHash('sha256')
    .update(`${config.zalo.appId}${rawBody}${timestamp}${config.zalo.oaSecretKey}`)
    .digest('hex');

  if (received === computed) return true;

  console.warn(
    `[zalo] signature mismatch (formula unconfirmed — capture this for verification):\n` +
      `  header=${header}\n  computed=${computed}\n  timestamp=${timestamp}`
  );
  return !isEnforced();
}

function isEnforced() {
  return process.env.ZALO_SIGNATURE_ENFORCE === '1';
}

module.exports = { verify };
