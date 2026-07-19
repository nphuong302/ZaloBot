/**
 * LLM triage for open_text/photo_submit submissions: assesses whether the
 * submission plausibly completes the task. Never issues a final grade — output
 * is {completed, confidence, note}; low confidence routes to needs_review.
 * Provider is whatever LLM_PROVIDER selects — see src/llm/providers.js.
 */
const { completeJson, isConfigured } = require('../llm');
const config = require('../../config/config');

const TRIAGE_SCHEMA = {
  type: 'object',
  properties: {
    completed: { type: 'boolean', description: 'Does the submission plausibly complete the task per the rubric?' },
    confidence: { type: 'number', description: 'Confidence 0.0-1.0 in the completed judgment' },
    note: { type: 'string', description: 'One short sentence in Vietnamese explaining the assessment' },
  },
  required: ['completed', 'confidence', 'note'],
  additionalProperties: false,
};

/**
 * @param task       task object (instructions + rubric)
 * @param submission { text } or { imagePath }
 * @returns {{ completed, confidence, note, status }} status = graded | needs_review
 *          On API failure returns needs_review with confidence 0 — a submission is never lost.
 */
async function triageSubmission(task, submission) {
  if (!isConfigured()) {
    const envVar = config.llm.apiKeyEnv || 'LLM_API_KEY';
    return { completed: null, confidence: 0, note: `Chưa cấu hình ${envVar} — chờ giáo viên duyệt.`, status: 'needs_review' };
  }

  let prompt =
    `Nhiệm vụ học sinh phải làm:\n${task.instructions || task.title || ''}\n\n` +
    `Rubric đánh giá hoàn thành:\n${task.rubric || '(không có rubric — đánh giá dựa trên instructions)'}\n\n` +
    `Hãy đánh giá bài nộp dưới đây có hoàn thành nhiệm vụ theo rubric không. ` +
    `Đây là bước sàng lọc, không phải chấm điểm cuối cùng.`;

  if (!submission.imagePath) {
    prompt += `\n\nBài nộp của học sinh:\n${submission.text || '(trống)'}`;
  }

  try {
    const { completed, confidence, note } = await completeJson({
      model: config.llm.triageModel,
      prompt,
      schema: TRIAGE_SCHEMA,
      schemaName: 'submit_triage',
      imagePath: submission.imagePath || null,
    });

    const status = completed === true && confidence >= config.llm.confidenceThreshold ? 'graded' : 'needs_review';
    return { completed, confidence, note, status };
  } catch (e) {
    console.error(`[triage] ${config.llm.label} call failed: ${e.message}`);
    return { completed: null, confidence: 0, note: `Lỗi hệ thống khi kiểm tra (${e.message}) — chờ giáo viên duyệt.`, status: 'needs_review' };
  }
}

module.exports = { triageSubmission };
