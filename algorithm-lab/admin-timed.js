const timedAdminDate = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
let timedAdminStudents = [];
let timedAdminDetail = null;

function timedAdminTime(value) {
  return value ? timedAdminDate.format(new Date(value)) : '—';
}

function timedAdminScore(attempt) {
  if (!attempt?.finishedAt) return '—';
  return attempt.score === null ? '미수집' : attempt.score.toFixed(1) + '점';
}

function timedAdminCells(row, values) {
  for (const value of values) {
    const cell = row.insertCell();
    cell.textContent = value;
  }
}

function saveTimedAdminData(data) {
  timedAdminStudents = data.students.map(student => {
    const latest = student.attempts[0];
    const lastSubmission = student.attempts.find(attempt => attempt.finishedAt);
    const scores = student.attempts.flatMap(attempt => attempt.score === null ? [] : [attempt.score]);
    return {...student, latest, lastSubmission,
      state: !latest ? 'ready' : latest.finishedAt ? 'complete' : 'active',
      retries: latest ? latest.attempt - 1 : 0, best: scores.length ? Math.max(...scores) : null};
  });
  renderTimedAdmin();
  if (timedAdminDetail && $('timed-admin-history').open) {
    const student = timedAdminStudents.find(item => item.id === timedAdminDetail);
    if (student) renderTimedAdminHistory(student);
    else $('timed-admin-history').close();
  }
}

function renderTimedAdmin() {
  const group = $('timed-admin-section').value;
  const state = $('timed-admin-state').value;
  const query = $('timed-admin-search').value.trim().toLocaleLowerCase();
  const cohort = timedAdminStudents.filter(s => group === 'all' || s.section === group);
  const visible = cohort.filter(s => (state === 'all' || s.state === state)
    && (s.student_no + ' ' + s.name).toLocaleLowerCase().includes(query));
  const scores = cohort.flatMap(s => s.lastSubmission?.score == null ? [] : [s.lastSubmission.score]);
  $('timed-admin-total').textContent = cohort.length + '명';
  $('timed-admin-active').textContent = cohort.filter(s => s.state === 'active').length + '명';
  $('timed-admin-complete').textContent = cohort.filter(s => s.state === 'complete').length + '명';
  $('timed-admin-retries').textContent = cohort.reduce((sum, s) => sum + s.retries, 0) + '회';
  $('timed-admin-average').textContent = scores.length
    ? (scores.reduce((sum, score) => sum + score, 0) / scores.length).toFixed(1) + '점' : '—';
  $('timed-admin-average-count').textContent = scores.length + '명 집계';
  const body = $('timed-admin-rows');
  body.replaceChildren();
  const labels = {ready: '미시작', active: '진행 중', complete: '제출 완료'};
  for (const student of visible) {
    const row = body.insertRow();
    timedAdminCells(row, [student.section + '분반', student.student_no, student.name,
      labels[student.state], timedAdminScore(student.lastSubmission),
      student.best === null ? '—' : student.best.toFixed(1) + '점', student.retries + '회']);
    const history = row.insertCell();
    if (student.latest) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = student.attempts.length + '회차 기록';
      button.setAttribute('aria-label', student.name + ' 회차별 기록');
      button.onclick = () => {
        timedAdminDetail = student.id;
        renderTimedAdminHistory(student);
        $('timed-admin-history').showModal();
      };
      history.append(button);
    } else history.textContent = '—';
  }
  $('timed-admin-empty').hidden = visible.length > 0;
}

function renderTimedAdminHistory(student) {
  $('timed-admin-history-title').textContent = student.section + '분반 · ' + student.student_no + ' ' + student.name;
  $('timed-admin-history-summary').textContent = '재도전 ' + student.retries + '회';
  const body = $('timed-admin-history-rows');
  body.replaceChildren();
  for (const attempt of student.attempts) {
    const kind = attempt.attempt === 1 ? '첫 연습'
      : attempt.answerAttempt === attempt.attempt ? '빈 코드로 시작' : '이전 답안으로 이어서 풀기';
    timedAdminCells(body.insertRow(), [attempt.attempt + '회차', kind, timedAdminTime(attempt.startedAt),
      timedAdminTime(attempt.finishedAt), timedAdminScore(attempt), attempt.solved == null ? '—' : attempt.solved + ' / 15']);
  }
}

function clearTimedAdminData() {
  timedAdminStudents = [];
  timedAdminDetail = null;
  renderTimedAdmin();
  $('timed-admin-history-rows').replaceChildren();
  $('timed-admin-history-title').textContent = $('timed-admin-history-summary').textContent = '';
}

function bindTimedAdmin() {
  $('timed-admin-section').onchange = $('timed-admin-state').onchange = renderTimedAdmin;
  $('timed-admin-search').oninput = renderTimedAdmin;
  $('timed-admin-history-close').onclick = () => $('timed-admin-history').close();
}
