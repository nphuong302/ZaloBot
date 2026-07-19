/**
 * Appends result rows to the teacher's Google Sheet gradebook.
 * SQLite is the source of truth; the Sheet is the teacher-facing view,
 * so a Sheets failure logs a warning but never fails the request.
 */
const fs = require('fs');
const { google } = require('googleapis');
const config = require('../../config/config');

let sheetsClient = null;

function isConfigured() {
  return Boolean(config.sheets.spreadsheetId) && fs.existsSync(config.sheets.keyPath);
}

function getClient() {
  if (!sheetsClient) {
    const auth = new google.auth.GoogleAuth({
      keyFile: config.sheets.keyPath,
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });
    sheetsClient = google.sheets({ version: 'v4', auth });
  }
  return sheetsClient;
}

/**
 * Row: [date, studentName, classId, level, taskId, taskType, status, scoreOrNote, confidence, timestamp]
 */
async function appendResultRow({ date, studentName, classId, level, taskId, taskType, status, scoreOrNote, confidence }) {
  if (!isConfigured()) {
    console.warn('[sheets] not configured (missing spreadsheet id or service account key) — row kept in SQLite only');
    return false;
  }
  try {
    await getClient().spreadsheets.values.append({
      spreadsheetId: config.sheets.spreadsheetId,
      range: `${config.sheets.sheetName}!A:J`,
      valueInputOption: 'USER_ENTERED',
      insertDataOption: 'INSERT_ROWS',
      requestBody: {
        values: [[
          date,
          studentName || '',
          classId,
          level,
          taskId,
          taskType,
          status,
          scoreOrNote ?? '',
          confidence ?? '',
          new Date().toISOString(),
        ]],
      },
    });
    return true;
  } catch (e) {
    console.warn(`[sheets] append failed (row kept in SQLite): ${e.message}`);
    return false;
  }
}

module.exports = { appendResultRow, isConfigured };
