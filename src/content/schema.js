const TASK_TYPES = ['mcq', 'fill_blank', 'open_text', 'photo_submit'];

const ERROR_CATEGORIES = [
  'cant_locate_information',
  'distractor_choice',
  'vocabulary_gap',
  'spelling_grammar',
];

/**
 * Validates a parsed day-content object. Returns an array of error strings (empty = valid).
 */
function validateDayContent(doc, fileLabel = 'content') {
  const errors = [];
  const err = (msg) => errors.push(`${fileLabel}: ${msg}`);

  if (!doc || typeof doc !== 'object') return [`${fileLabel}: not a JSON object`];

  for (const field of ['class_id', 'date', 'level']) {
    if (!doc[field] || typeof doc[field] !== 'string') err(`missing or non-string "${field}"`);
  }
  if (doc.date && !/^\d{4}-\d{2}-\d{2}$/.test(doc.date)) err(`"date" must be YYYY-MM-DD, got "${doc.date}"`);
  if (!Array.isArray(doc.tasks) || doc.tasks.length === 0) {
    err('"tasks" must be a non-empty array');
    return errors;
  }

  const seenIds = new Set();
  doc.tasks.forEach((task, i) => {
    const label = `tasks[${i}]${task.id ? ` (${task.id})` : ''}`;
    if (!task.id) err(`${label}: missing "id"`);
    else if (seenIds.has(task.id)) err(`${label}: duplicate id`);
    else seenIds.add(task.id);

    if (!TASK_TYPES.includes(task.type)) err(`${label}: type must be one of ${TASK_TYPES.join('|')}`);
    if (!task.section) err(`${label}: missing "section"`);

    if (task.type === 'mcq') {
      if (!Array.isArray(task.options) || task.options.length < 2) err(`${label}: mcq needs "options" (2+)`);
      if (!task.question) err(`${label}: mcq needs "question"`);
      if (typeof task.answer_key !== 'string') err(`${label}: mcq needs string "answer_key" (e.g. "B")`);
      else if (Array.isArray(task.options)) {
        const letters = task.options.map((_, idx) => String.fromCharCode(65 + idx));
        if (!letters.includes(task.answer_key.toUpperCase())) {
          err(`${label}: answer_key "${task.answer_key}" not in option range A-${letters[letters.length - 1]}`);
        }
      }
    }
    if (task.type === 'fill_blank') {
      if (!task.prompt) err(`${label}: fill_blank needs "prompt"`);
      if (!Array.isArray(task.answer_key) || task.answer_key.length === 0) {
        err(`${label}: fill_blank needs "answer_key" as non-empty array of accepted answers`);
      }
    }
    if (task.type === 'open_text' || task.type === 'photo_submit') {
      if (!task.instructions) err(`${label}: ${task.type} needs "instructions"`);
      if (!task.rubric) err(`${label}: ${task.type} needs "rubric" (used by LLM triage)`);
    }
    if (task.error_category && !ERROR_CATEGORIES.includes(task.error_category)) {
      err(`${label}: unknown error_category "${task.error_category}" (allowed: ${ERROR_CATEGORIES.join('|')})`);
    }
    if (task.points != null && typeof task.points !== 'number') err(`${label}: "points" must be a number`);
  });

  return errors;
}

module.exports = { TASK_TYPES, ERROR_CATEGORIES, validateDayContent };
