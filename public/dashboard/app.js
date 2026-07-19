/* Dashboard quiz: loads today's mcq/fill_blank tasks and submits answers for server-side grading. */
(function () {
  const app = document.getElementById('app');
  const token = new URLSearchParams(location.search).get('token');

  if (!token) {
    render(errorBox('Thiếu mã truy cập. Nhắn "task" cho bot Zalo để lấy link mới.'));
    return;
  }

  let quiz = null;

  fetch(`/api/quiz?token=${encodeURIComponent(token)}`)
    .then(async (r) => {
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Không tải được bài tập.');
      quiz = data;
      render(quizView(data));
    })
    .catch((e) => render(errorBox(e.message)));

  function render(html) {
    app.innerHTML = html;
    const btn = document.getElementById('submit-btn');
    if (btn) btn.addEventListener('click', submit);
  }

  function esc(s) {
    const div = document.createElement('div');
    div.textContent = String(s ?? '');
    return div.innerHTML;
  }

  function errorBox(msg) {
    return `<div class="error-box">${esc(msg)}</div>`;
  }

  function quizView(data) {
    const pending = data.tasks.filter((t) => !t.alreadySubmitted);
    let html = `
      <div class="header">
        <h1>Daily Challenge — Level ${esc(data.level)}</h1>
        <div class="meta">${esc(data.studentName || '')} · ${esc(data.classId)} · ${esc(data.date)}</div>
      </div>`;

    if (data.tasks.length === 0) {
      return html + errorBox('Hôm nay không có bài trắc nghiệm/điền từ trên dashboard.');
    }

    let currentSection = null;
    for (const task of data.tasks) {
      if (task.section !== currentSection) {
        currentSection = task.section;
        html += `<div class="section-label">${esc(currentSection)}</div>`;
      }
      html += taskCard(task);
    }

    if (pending.length > 0) {
      html += `<button class="submit-btn" id="submit-btn">Nộp bài (${pending.length} câu)</button>`;
    } else {
      html += `<div class="result-banner">✅ Bạn đã nộp tất cả các câu hôm nay.</div>`;
    }
    return html;
  }

  function taskCard(task) {
    let body;
    if (task.alreadySubmitted) {
      body = `<div class="submitted-note">✅ Đã nộp</div>`;
    } else if (task.type === 'mcq') {
      body = task.options
        .map((opt, i) => {
          const letter = String.fromCharCode(65 + i);
          return `<label class="option"><input type="radio" name="${esc(task.id)}" value="${letter}"><span><b>${letter}.</b> ${esc(opt)}</span></label>`;
        })
        .join('');
    } else {
      body = `<input class="fill-input" type="text" name="${esc(task.id)}" placeholder="Điền câu trả lời…" autocomplete="off">`;
    }
    return `
      <div class="task" data-task-id="${esc(task.id)}">
        ${task.title ? `<div class="title">${esc(task.title)}</div>` : ''}
        <div class="question">${esc(task.question)}</div>
        ${body}
      </div>`;
  }

  function collectAnswers() {
    const answers = {};
    for (const task of quiz.tasks) {
      if (task.alreadySubmitted) continue;
      if (task.type === 'mcq') {
        const checked = document.querySelector(`input[name="${CSS.escape(task.id)}"]:checked`);
        if (checked) answers[task.id] = checked.value;
      } else {
        const input = document.querySelector(`input[name="${CSS.escape(task.id)}"]`);
        if (input && input.value.trim()) answers[task.id] = input.value.trim();
      }
    }
    return answers;
  }

  function submit() {
    const answers = collectAnswers();
    const unanswered = quiz.tasks.filter((t) => !t.alreadySubmitted && !(t.id in answers)).length;
    if (Object.keys(answers).length === 0) {
      alert('Bạn chưa trả lời câu nào.');
      return;
    }
    if (unanswered > 0 && !confirm(`Còn ${unanswered} câu chưa trả lời. Nộp luôn?`)) return;

    const btn = document.getElementById('submit-btn');
    btn.disabled = true;
    btn.textContent = 'Đang chấm…';

    fetch('/api/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, answers }),
    })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || 'Nộp bài thất bại.');
        render(resultView(data));
        window.scrollTo(0, 0);
      })
      .catch((e) => {
        btn.disabled = false;
        btn.textContent = 'Nộp bài';
        alert(e.message);
      });
  }

  function resultView(data) {
    const resultByTask = new Map(data.results.map((r) => [r.taskId, r]));
    let html = `
      <div class="result-banner">
        <div>Kết quả của bạn</div>
        <div class="score">${data.totalScore}/${data.totalMax}</div>
        <div>Điểm đã được ghi vào sổ điểm của giáo viên.</div>
      </div>`;

    for (const task of quiz.tasks) {
      const r = resultByTask.get(task.id);
      if (!r || r.skipped) continue;
      html += `
        <div class="task ${r.correct ? 'correct' : 'wrong'}">
          <div class="question">${esc(task.question)}</div>
          <div class="feedback ${r.correct ? 'ok' : 'no'}">
            ${r.correct ? '✅ Chính xác' : `❌ Chưa đúng — đáp án: ${esc(r.expected)}`}
          </div>
        </div>`;
    }
    html += `<div class="result-banner">Nhớ ghi vào sổ: Record your score: ${data.totalScore}/${data.totalMax} ✍️</div>`;
    return html;
  }
})();
