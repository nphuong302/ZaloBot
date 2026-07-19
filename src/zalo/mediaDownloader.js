/** Downloads a student-sent image from the Zalo CDN into data/uploads/. */
const fs = require('fs');
const path = require('path');
const config = require('../../config/config');
const { getValidToken } = require('./zaloClient');

async function downloadImage(url, classId, zaloUserId) {
  const dir = path.join(config.paths.uploadsDir, classId || 'unassigned', zaloUserId);
  fs.mkdirSync(dir, { recursive: true });
  const filePath = path.join(dir, `${Date.now()}.jpg`);

  // CDN URLs are usually public; retry with the OA token if the plain GET is rejected.
  let res = await fetch(url);
  if (!res.ok) {
    const token = await getValidToken();
    res = await fetch(url, { headers: { access_token: token } });
  }
  if (!res.ok) throw new Error(`Image download failed: HTTP ${res.status}`);

  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(filePath, buf);
  return filePath;
}

module.exports = { downloadImage };
