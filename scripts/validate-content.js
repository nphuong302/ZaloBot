/**
 * Validates every JSON file under content/<class_id>/ against the day-content schema.
 * Usage: node scripts/validate-content.js [class_id]
 */
const fs = require('fs');
const path = require('path');
const config = require('../config/config');
const { validateDayContent } = require('../src/content/schema');

const onlyClass = process.argv[2];
const contentDir = config.paths.contentDir;

if (!fs.existsSync(contentDir)) {
  console.error(`Content directory not found: ${contentDir}`);
  process.exit(1);
}

const classes = fs
  .readdirSync(contentDir, { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => e.name)
  .filter((name) => !onlyClass || name === onlyClass);

let totalFiles = 0;
let totalErrors = 0;

for (const classId of classes) {
  const dir = path.join(contentDir, classId);
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
  for (const file of files) {
    totalFiles += 1;
    const label = `${classId}/${file}`;
    let doc;
    try {
      doc = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    } catch (e) {
      console.error(`❌ ${label}: invalid JSON — ${e.message}`);
      totalErrors += 1;
      continue;
    }
    const errors = validateDayContent(doc, label);

    const nameMatch = file.match(/^(\d{4}-\d{2}-\d{2})_(.+)\.json$/);
    if (!nameMatch) {
      errors.push(`${label}: filename must be YYYY-MM-DD_<level>.json`);
    } else {
      if (doc.date && doc.date !== nameMatch[1]) errors.push(`${label}: filename date ${nameMatch[1]} != content date ${doc.date}`);
      if (doc.level && doc.level !== nameMatch[2]) errors.push(`${label}: filename level ${nameMatch[2]} != content level ${doc.level}`);
      if (doc.class_id && doc.class_id !== classId) errors.push(`${label}: folder ${classId} != content class_id ${doc.class_id}`);
    }

    if (errors.length > 0) {
      totalErrors += errors.length;
      for (const err of errors) console.error(`❌ ${err}`);
    } else {
      console.log(`✅ ${label} (${doc.tasks.length} tasks)`);
    }
  }
}

console.log(`\n${totalFiles} file(s) checked, ${totalErrors} error(s).`);
process.exit(totalErrors > 0 ? 1 : 0);
