const express = require('express');
const path = require('path');
const config = require('./config/config');
const { getDb } = require('./src/db/db');
const { listClasses, loadDayContent, todayStr } = require('./src/content/contentLoader');

const app = express();

// Zalo webhook needs the raw body for signature verification, so it registers
// its own parser; mount it before any global JSON parsing.
app.use('/webhook', require('./src/webhook/zaloWebhook'));

app.use('/', require('./src/dashboard/dashboardApi'));
app.use('/admin', require('./src/quests/adminApi'));
app.use('/dashboard', express.static(path.join(__dirname, 'public', 'dashboard')));

app.get('/health', (req, res) => {
  const classes = listClasses();
  const date = todayStr();
  const contentToday = {};
  for (const classId of classes) {
    for (const level of config.levels) {
      let loaded = false;
      try {
        loaded = !!loadDayContent(classId, date, level);
      } catch {
        loaded = 'INVALID';
      }
      contentToday[`${classId}/${level}`] = loaded;
    }
  }
  res.json({ status: 'ok', date, classes, content_today: contentToday });
});

getDb();
if (process.env.DRY_RUN !== '1' && config.zalo.refreshToken) {
  require('./src/zalo/zaloClient').startTokenRefreshLoop();
}
app.listen(config.port, () => {
  console.log(`ZaloBot server listening on http://localhost:${config.port}`);
  console.log(`Health check:   http://localhost:${config.port}/health`);
  console.log(`Public URL:     ${config.publicBaseUrl}`);
});
