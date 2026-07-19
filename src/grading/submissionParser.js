/**
 * Parses "Họ và tên hoàn thành phần ..." text submissions and resolves which
 * task they refer to. The regex lives in .env (SUBMISSION_PATTERN) because the
 * real message syntax must be tuned against actual student messages.
 */
const config = require('../../config/config');

/** Strips Vietnamese diacritics for fuzzy matching. */
function stripDiacritics(s) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function fuzzy(s) {
  return stripDiacritics(String(s).toLowerCase()).replace(/\s+/g, ' ').trim();
}

/**
 * @returns {{ fullName, part, note } | null}
 */
function parseSubmissionText(text) {
  const m = config.submission.pattern.exec(String(text).normalize('NFC').trim());
  if (!m || !m.groups) return null;
  return {
    fullName: m.groups.fullName?.trim() || '',
    part: m.groups.part?.trim() || '',
    note: m.groups.note?.trim() || '',
  };
}

/**
 * Resolves a spoken "part" against the day's tasks.
 * Only open_text/photo_submit tasks are candidates (objective tasks are done on the dashboard).
 * @returns {{ match: task|null, candidates: task[] }}
 *   match set when exactly one task matches; candidates listed when ambiguous (0 or 2+).
 */
function resolveTask(part, tasks) {
  const submittable = tasks.filter((t) => t.type === 'open_text' || t.type === 'photo_submit');
  if (submittable.length === 0) return { match: null, candidates: [] };

  const needle = fuzzy(part);
  if (needle) {
    const hits = submittable.filter((t) => {
      const haystacks = [t.section, t.title, t.id].filter(Boolean).map(fuzzy);
      return haystacks.some((h) => h.includes(needle) || needle.includes(h));
    });
    if (hits.length === 1) return { match: hits[0], candidates: [] };
    if (hits.length > 1) return { match: null, candidates: hits };
  }
  if (submittable.length === 1) return { match: submittable[0], candidates: [] };
  return { match: null, candidates: submittable };
}

module.exports = { parseSubmissionText, resolveTask, fuzzy };
