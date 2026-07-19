/**
 * Zalo OA API client: send messages, refresh tokens.
 * Tokens live in SQLite (seeded from .env on first run) because the access token
 * expires hourly and the refresh token rotates on every refresh.
 */
const config = require('../../config/config');
const { getDb } = require('../db/db');

const TOKEN_LIFETIME_MS = 60 * 60 * 1000; // ~1h per Zalo docs
const REFRESH_MARGIN_MS = 10 * 60 * 1000; // refresh 10 min early

function getTokenRow() {
  let row = getDb().prepare('SELECT * FROM zalo_tokens WHERE id = 1').get();
  if (!row && config.zalo.accessToken) {
    getDb()
      .prepare('INSERT INTO zalo_tokens (id, access_token, refresh_token, expires_at) VALUES (1, ?, ?, ?)')
      .run(config.zalo.accessToken, config.zalo.refreshToken, new Date(Date.now() + TOKEN_LIFETIME_MS).toISOString());
    row = getDb().prepare('SELECT * FROM zalo_tokens WHERE id = 1').get();
  }
  return row;
}

function saveTokens(accessToken, refreshToken) {
  getDb()
    .prepare(
      `INSERT INTO zalo_tokens (id, access_token, refresh_token, expires_at) VALUES (1, @a, @r, @e)
       ON CONFLICT(id) DO UPDATE SET access_token=@a, refresh_token=@r, expires_at=@e`
    )
    .run({ a: accessToken, r: refreshToken, e: new Date(Date.now() + TOKEN_LIFETIME_MS).toISOString() });
}

async function refreshAccessToken() {
  const row = getTokenRow();
  if (!row?.refresh_token) throw new Error('No Zalo refresh token available (set ZALO_REFRESH_TOKEN in .env)');

  const res = await fetch(config.zalo.oauthTokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      secret_key: config.zalo.appSecret,
    },
    body: new URLSearchParams({
      app_id: config.zalo.appId,
      grant_type: 'refresh_token',
      refresh_token: row.refresh_token,
    }),
  });
  const data = await res.json();
  if (!data.access_token) throw new Error(`Zalo token refresh failed: ${JSON.stringify(data)}`);
  saveTokens(data.access_token, data.refresh_token || row.refresh_token);
  console.log('[zalo] access token refreshed');
  return data.access_token;
}

async function getValidToken() {
  const row = getTokenRow();
  if (!row?.access_token) throw new Error('No Zalo access token (set ZALO_ACCESS_TOKEN in .env)');
  if (new Date(row.expires_at).getTime() - Date.now() < REFRESH_MARGIN_MS) {
    try {
      return await refreshAccessToken();
    } catch (e) {
      console.warn(`[zalo] refresh failed, trying existing token: ${e.message}`);
    }
  }
  return row.access_token;
}

/** Sends a plain text message to a user (CS message, valid within the 48h reply window). */
async function sendText(zaloUserId, text) {
  if (process.env.DRY_RUN === '1') {
    console.log(`[zalo DRY_RUN] to ${zaloUserId}:\n${text}\n`);
    return { dryRun: true };
  }
  const token = await getValidToken();
  const res = await fetch(`${config.zalo.apiBase}/message/cs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', access_token: token },
    body: JSON.stringify({ recipient: { user_id: zaloUserId }, message: { text } }),
  });
  const data = await res.json();
  if (data.error && data.error !== 0) {
    console.error(`[zalo] sendText error ${data.error}: ${data.message}`);
  }
  return data;
}

/** Keeps the token warm while the server runs (class-window model: server only runs a few hours). */
function startTokenRefreshLoop() {
  setInterval(() => {
    getValidToken().catch((e) => console.warn(`[zalo] token refresh loop: ${e.message}`));
  }, 50 * 60 * 1000);
}

module.exports = { sendText, getValidToken, refreshAccessToken, startTokenRefreshLoop };
