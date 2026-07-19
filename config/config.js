require('dotenv').config();

const path = require('path');
const { PROVIDERS } = require('../src/llm/providers');

const ROOT = path.resolve(__dirname, '..');

const providerName = process.env.LLM_PROVIDER || 'gemini';
const provider = PROVIDERS[providerName];
if (!provider) {
  throw new Error(
    `LLM_PROVIDER="${providerName}" khong hop le. Chon mot trong: ${Object.keys(PROVIDERS).join(', ')}`
  );
}

const config = {
  root: ROOT,
  port: parseInt(process.env.PORT || '3000', 10),
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || 'http://localhost:3000').replace(/\/$/, ''),

  dashboardTokenSecret: process.env.DASHBOARD_TOKEN_SECRET || 'dev-secret-change-me',
  dashboardTokenTtlMinutes: parseInt(process.env.DASHBOARD_TOKEN_TTL_MINUTES || '180', 10),

  zalo: {
    appId: process.env.ZALO_APP_ID || '',
    appSecret: process.env.ZALO_APP_SECRET || '',
    accessToken: process.env.ZALO_ACCESS_TOKEN || '',
    refreshToken: process.env.ZALO_REFRESH_TOKEN || '',
    oaSecretKey: process.env.ZALO_OA_SECRET_KEY || '',
    apiBase: 'https://openapi.zalo.me/v3.0/oa',
    oauthTokenUrl: 'https://oauth.zaloapp.com/v4/oa/access_token',
  },

  llm: {
    provider: providerName,
    label: provider.label,
    // LLM_API_KEY wins; otherwise the provider's own env var (e.g. GEMINI_API_KEY)
    apiKey: process.env.LLM_API_KEY || (provider.apiKeyEnv ? process.env[provider.apiKeyEnv] || '' : ''),
    apiKeyEnv: provider.apiKeyEnv,
    baseUrl: process.env.LLM_BASE_URL || provider.baseURL,
    triageModel: process.env.LLM_TRIAGE_MODEL || provider.defaultModel,
    questModel: process.env.LLM_QUEST_MODEL || provider.defaultModel,
    supportsVision: provider.vision,
    supportsJsonSchema: provider.jsonSchema,
    confidenceThreshold: parseFloat(process.env.TRIAGE_CONFIDENCE_THRESHOLD || '0.75'),
  },

  sheets: {
    keyPath: path.resolve(ROOT, process.env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH || 'config/service-account.json'),
    spreadsheetId: process.env.GRADEBOOK_SPREADSHEET_ID || '',
    sheetName: process.env.GRADEBOOK_SHEET_NAME || 'Gradebook',
  },

  submission: {
    // Named groups required: fullName, part, note
    pattern: new RegExp(
      process.env.SUBMISSION_PATTERN ||
        '^(?<fullName>.+?)\\s+ho[àa]n th[àa]nh\\s+(?:ph[ầa]n|b[àa]i)\\s+(?<part>[^:]+?)\\s*(?::\\s*(?<note>.*))?$',
      'iu'
    ),
    photoLinkWindowMinutes: parseInt(process.env.PHOTO_LINK_WINDOW_MINUTES || '10', 10),
  },

  paths: {
    contentDir: path.join(ROOT, 'content'),
    dataDir: path.join(ROOT, 'data'),
    dbFile: path.join(ROOT, 'data', 'zalobot.sqlite3'),
    uploadsDir: path.join(ROOT, 'data', 'uploads'),
  },

  levels: ['5.0', '6.5'],
};

module.exports = config;
