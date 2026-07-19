/**
 * Personalised quests: derives a student's weak areas from submission history
 * and asks the LLM to generate one short follow-up task per weak category.
 * Quests are stored in SQLite and delivered the next time the student messages
 * the bot (Zalo CS messages only work within the 48h reply window).
 */
const crypto = require('crypto');
const { completeJson, isConfigured } = require('../llm');
const config = require('../../config/config');
const submissionsRepo = require('../db/repositories/submissionsRepo');
const questsRepo = require('../db/repositories/questsRepo');
const studentsRepo = require('../db/repositories/studentsRepo');
const { appendResultRow } = require('../sheets/gradebookWriter');

const CATEGORY_LABELS = {
  cant_locate_information: "Can't locate the information (không tìm được thông tin trong bài)",
  distractor_choice: 'Choose the distractor (chọn nhầm đáp án bẫy)',
  vocabulary_gap: 'Vocabulary gap (thiếu từ vựng)',
  spelling_grammar: 'Spelling/grammar (chính tả/ngữ pháp)',
};

const QUEST_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Short task title in Vietnamese' },
    instructions: { type: 'string', description: 'Concrete instructions in Vietnamese, a task doable in <= 15 minutes' },
    rubric: { type: 'string', description: 'Completion rubric in English for automated triage' },
  },
  required: ['title', 'instructions', 'rubric'],
  additionalProperties: false,
};

/**
 * Generates up to `maxQuests` quests for one student. Returns the created quest rows.
 */
async function generateQuestsForStudent(studentId, maxQuests = 2) {
  if (!isConfigured()) throw new Error(`${config.llm.apiKeyEnv || 'LLM_API_KEY'} not configured`);

  const student = studentsRepo.findById(studentId);
  if (!student) throw new Error(`student ${studentId} not found`);

  const alreadyAssigned = questsRepo.listByStudent(studentId, 'assigned');
  if (alreadyAssigned.length > 0) return { created: [], skipped: 'student already has assigned quests' };

  const weak = submissionsRepo.weakCategories(studentId, maxQuests);
  if (weak.length === 0) return { created: [], skipped: 'no weak categories found yet' };

  const created = [];
  for (const { error_category, miss_count } of weak) {
    let proposal;
    try {
      proposal = await completeJson({
        model: config.llm.questModel,
        schema: QUEST_SCHEMA,
        schemaName: 'propose_quest',
        prompt:
          `Học sinh IELTS level ${student.level} đang yếu ở lỗi: ${CATEGORY_LABELS[error_category] || error_category} ` +
          `(sai/chưa hoàn thành ${miss_count} lần gần đây).\n\n` +
          `Hãy đề xuất MỘT bài tập ngắn (<= 15 phút) giúp học sinh luyện đúng điểm yếu này, ` +
          `phù hợp IELTS band ${student.level}. Instructions viết tiếng Việt, rõ ràng, học sinh tự làm được ` +
          `và nộp qua tin nhắn hoặc ảnh chụp.`,
      });
    } catch (e) {
      console.error(`[quests] ${config.llm.label} call failed for ${error_category}: ${e.message}`);
      continue;
    }

    const questTaskId = `quest-${crypto.randomUUID().slice(0, 8)}`;
    const quest = questsRepo.insert({
      student_id: studentId,
      quest_task_id: questTaskId,
      error_category,
      task_json: { ...proposal, id: questTaskId, type: 'open_text', section: 'Quest' },
    });
    created.push(quest);

    appendResultRow({
      date: new Date().toISOString().slice(0, 10),
      studentName: student.full_name,
      classId: student.class_id,
      level: student.level,
      taskId: questTaskId,
      taskType: 'quest',
      status: 'assigned',
      scoreOrNote: `[${error_category}] ${proposal.title}`,
    });
  }
  return { created };
}

module.exports = { generateQuestsForStudent };
