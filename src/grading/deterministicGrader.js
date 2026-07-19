/**
 * Deterministic grading for objective task types. No LLM involvement:
 * mcq compares the chosen option letter, fill_blank compares normalized text
 * against the accepted-answer list.
 */

function normalize(s) {
  return String(s).trim().toLowerCase().normalize('NFC').replace(/\s+/g, ' ');
}

/**
 * @param task    task object from a day-content file
 * @param answer  student's answer: option letter for mcq, free text for fill_blank
 * @returns {{ correct: boolean, score: number, maxScore: number, expected: string }}
 */
function gradeTask(task, answer) {
  const maxScore = task.points ?? 1;

  if (task.type === 'mcq') {
    const correct = normalize(answer) === normalize(task.answer_key);
    return { correct, score: correct ? maxScore : 0, maxScore, expected: task.answer_key };
  }

  if (task.type === 'fill_blank') {
    const accepted = task.answer_key.map(normalize);
    const correct = accepted.includes(normalize(answer));
    return { correct, score: correct ? maxScore : 0, maxScore, expected: task.answer_key[0] };
  }

  throw new Error(`gradeTask: unsupported type "${task.type}" (only mcq/fill_blank are deterministic)`);
}

module.exports = { gradeTask, normalize };
