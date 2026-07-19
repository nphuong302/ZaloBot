/**
 * End-to-end smoke test without Zalo or an LLM: starts the server with DRY_RUN=1,
 * simulates a student onboarding via webhook events, pulls the dashboard quiz,
 * submits answers (one deliberately wrong), and checks grading + DB rows.
 *
 * Usage: node scripts/smoke-test.js
 */
process.env.DRY_RUN = '1';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const config = require('../config/config');

// Use a throwaway DB so the smoke test never pollutes real data.
const testDb = path.join(config.paths.dataDir, 'smoke-test.sqlite3');
for (const suffix of ['', '-wal', '-shm']) {
  if (fs.existsSync(testDb + suffix)) fs.unlinkSync(testDb + suffix);
}
config.paths.dbFile = testDb;

// Blank the LLM key even if .env has one, so the test never hits a real API
// and triage deterministically routes to needs_review.
config.llm.apiKey = '';
config.llm.provider = 'none';

const BASE = `http://localhost:${config.port}`;
const USER = 'smoke-test-user-1';

async function webhook(event) {
  const res = await fetch(`${BASE}/webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(event),
  });
  assert.strictEqual(res.status, 200, `webhook returned ${res.status}`);
  // Handlers run async after the 200 ack; give them a moment.
  await new Promise((r) => setTimeout(r, 300));
}

function textEvent(text) {
  return {
    event_name: 'user_send_text',
    timestamp: String(Date.now()),
    sender: { id: USER },
    message: { msg_id: `m${Date.now()}`, text },
  };
}

async function main() {
  // Ensure today's content exists: clone the demo file to today's date.
  const { todayStr } = require('../src/content/contentLoader');
  const demoDir = path.join(config.paths.contentDir, 'demo-class');
  const template = JSON.parse(fs.readFileSync(path.join(demoDir, '2026-07-06_5.0.json'), 'utf8'));
  template.date = todayStr();
  const todayFile = path.join(demoDir, `${todayStr()}_5.0.json`);
  fs.writeFileSync(todayFile, JSON.stringify(template, null, 2));

  require('../server');
  await new Promise((r) => setTimeout(r, 500));

  console.log('\n--- 1. health ---');
  const health = await (await fetch(`${BASE}/health`)).json();
  assert.strictEqual(health.status, 'ok');
  console.log('✅ health ok, classes:', health.classes.join(', '));

  console.log('\n--- 2. onboarding via webhook ---');
  await webhook({ event_name: 'follow', timestamp: String(Date.now()), follower: { id: USER } });
  await webhook(textEvent('Nguyễn Văn An'));   // name
  await webhook(textEvent('1'));               // class (demo-class)
  await webhook(textEvent('1'));               // level 5.0

  const studentsRepo = require('../src/db/repositories/studentsRepo');
  const student = studentsRepo.findByZaloId(USER);
  assert.ok(student, 'student row created');
  assert.strictEqual(student.onboarding_state, 'ready');
  assert.strictEqual(student.level, '5.0');
  console.log(`✅ onboarded: ${student.full_name} / ${student.class_id} / ${student.level}`);

  console.log('\n--- 3. dashboard quiz ---');
  const { issueToken } = require('../src/dashboard/tokens');
  const token = issueToken(student.id);
  const quiz = await (await fetch(`${BASE}/api/quiz?token=${encodeURIComponent(token)}`)).json();
  assert.ok(Array.isArray(quiz.tasks) && quiz.tasks.length === 4, `expected 4 quiz tasks, got ${quiz.tasks?.length}`);
  assert.ok(!JSON.stringify(quiz).includes('answer_key'), 'answer keys must not leak to the client');
  console.log(`✅ quiz served: ${quiz.tasks.length} tasks, no answer keys in payload`);

  console.log('\n--- 4. submit (1 wrong on purpose) ---');
  const submitRes = await (
    await fetch(`${BASE}/api/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token,
        answers: {
          'mon-5.0-listening-1': 'B', // correct
          'mon-5.0-listening-2': 'C', // WRONG (correct: A)
          'mon-5.0-vocab-1': 'Distractor', // correct, case-insensitive
          'mon-5.0-vocab-2': 'extinct', // correct
        },
      }),
    })
  ).json();
  assert.strictEqual(submitRes.totalScore, 3, `expected 3/4, got ${submitRes.totalScore}/${submitRes.totalMax}`);
  assert.strictEqual(submitRes.totalMax, 4);
  const wrong = submitRes.results.find((r) => r.taskId === 'mon-5.0-listening-2');
  assert.strictEqual(wrong.correct, false);
  assert.strictEqual(wrong.expected, 'A');
  console.log(`✅ graded ${submitRes.totalScore}/${submitRes.totalMax}, wrong answer flagged with expected=A`);

  console.log('\n--- 5. resubmit protection ---');
  const again = await (
    await fetch(`${BASE}/api/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, answers: { 'mon-5.0-listening-1': 'A' } }),
    })
  ).json();
  assert.strictEqual(again.results[0].skipped, true, 'resubmission must be skipped');
  console.log('✅ duplicate submission skipped');

  console.log('\n--- 6. text submission ("hoàn thành phần") ---');
  await webhook(textEvent('Nguyễn Văn An hoàn thành phần Reading: Main idea 1 is about cloning. Main idea 2 is ethics. Main idea 3 is cost.'));
  const submissionsRepo = require('../src/db/repositories/submissionsRepo');
  const subs = submissionsRepo.listByStudent(student.id);
  const textSub = subs.find((s) => s.submission_type === 'text');
  assert.ok(textSub, 'text submission recorded');
  assert.strictEqual(textSub.task_id, 'mon-5.0-reading-1');
  assert.strictEqual(textSub.status, 'needs_review', 'without an LLM API key triage must route to needs_review');
  console.log(`✅ text submission resolved to ${textSub.task_id}, status=${textSub.status}`);

  console.log('\n--- 7. invalid dashboard token rejected ---');
  const bad = await fetch(`${BASE}/api/quiz?token=garbage.token`);
  assert.strictEqual(bad.status, 401);
  console.log('✅ invalid token rejected with 401');

  console.log('\n--- 8. weak categories query ---');
  const weak = submissionsRepo.weakCategories(student.id);
  assert.ok(weak.length >= 1, 'expected at least one weak category');
  console.log('✅ weak categories:', weak.map((w) => `${w.error_category}(${w.miss_count})`).join(', '));

  fs.unlinkSync(todayFile);
  console.log('\n🎉 ALL SMOKE TESTS PASSED\n');
  process.exit(0);
}

main().catch((e) => {
  console.error('\n💥 SMOKE TEST FAILED:', e.message);
  process.exit(1);
});
