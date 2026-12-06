const timedMode = document.documentElement.classList.contains('timed-exam');
const timedLanguages = ['python', 'c', 'java'];
const timedFullscreenBrowserNote = '전체 화면을 지원하는 브라우저에서 이 페이지를 열어 주세요.';
const timed = {
  account: null, run: null, time: 0, anchor: 0, hints: {},
  hintBank: null, hintRequest: null,
  nextAttempt: 0, pending: null, syncing: false, lastPhase: '', note: '', hintNote: '',
  enteringFullscreen: false, fullscreenNote: '', reviewing: false, questionKey: '',
};

function timedProblems(bank) {
  return bank.filter(p => p.finalExam && !p.retired && p.chapter >= 6 && p.chapter <= 10
    && Number.isInteger(p.examOrder) && p.examOrder >= 1 && p.examOrder <= 3)
    .sort((a, b) => a.chapter - b.chapter || a.examOrder - b.examOrder)
    .map(p => {
      const tests = [...p.tests];
      const seen = new Set(tests.map(test => JSON.stringify(test.args)));
      for (const example of p.practiceExamples || []) {
        const key = JSON.stringify(example.args);
        if (seen.has(key)) continue;
        tests.push(example);
        seen.add(key);
      }
      const publicTests = tests.map(test => ({...test, public: true}));
      return {...p, tests: publicTests, practiceExamples: publicTests};
    });
}

function timedNow() {
  return timed.time ? timed.time + performance.now() - timed.anchor : Date.now();
}

function timedPhase() {
  if (!timedMode || !timed.account || cloud.expired) return 'connect';
  if (!timed.run) return 'ready';
  return timed.run.finishedAt ? 'complete' : 'active';
}

function timedIsActive() {
  return timedPhase() === 'active' && timed.pending !== 'finish';
}

function timedInFullscreen() {
  return document.fullscreenElement === document.documentElement;
}

function timedCanWork() {
  return timedIsActive() && timedInFullscreen() && !document.hidden;
}

function timedCacheKey() {
  return 'dju-algorithm-lab-timed-v1:session:' + timed.account;
}

function timedHintSlotKey() {
  return timedCacheKey() + ':hint-slot';
}

function timedSharedHintSlot() {
  try { return Number(localStorage.getItem(timedHintSlotKey())) || 0; }
  catch { return 0; }
}

function timedHoldHintSlot(until) {
  timed.nextAttempt = until;
  try {
    if (until > timedSharedHintSlot()) localStorage.setItem(timedHintSlotKey(), String(until));
  } catch {}
}

function timedSaveSession() {
  try {
    localStorage.setItem(timedCacheKey(), JSON.stringify({
      run: timed.run, offset: timedNow() - Date.now(), hints: timed.hints,
    }));
  } catch {}
}

function timedReadRun(data) {
  const attempt = data?.attempt ?? 1;
  if (!Number.isInteger(attempt) || attempt < 1 || !Number.isFinite(Date.parse(data?.startedAt))) return null;
  const {startedAt, finishedAt, nextHintAt} = data;
  return {attempt, startedAt, finishedAt, nextHintAt};
}

function timedApplyRun(run) {
  const current = timed.run;
  if (current && (!run || run.attempt < current.attempt
      || (run.attempt === current.attempt && current.finishedAt && !run.finishedAt))) return false;
  if (run?.attempt !== current?.attempt && timed.pending === 'hint') {
    timed.hintRequest = null;
    timed.pending = null;
  }
  timed.run = run;
  return true;
}

function timedAcceptRun(data) {
  const server = Date.parse(data.serverNow);
  const run = timedReadRun(data);
  if (!Number.isFinite(server) || (data.state !== 'ready' && !run)) {
    throw new Error('연습 상태를 확인할 수 없습니다.');
  }
  if (!timedApplyRun(run)) return;
  timed.time = server;
  timed.anchor = performance.now();
  if (data.hintBank?.problems) timed.hintBank = data.hintBank;
  timedSaveSession();
}

function timedUseAccount(id, initialStatus) {
  if (timed.account !== id) {
    timed.account = id;
    timed.run = null;
    timed.time = timed.nextAttempt = 0;
    timed.hints = {};
    timed.hintBank = timed.hintRequest = null;
    if (timed.pending === 'hint') timed.pending = null;
    $('timed-hint-question').value = '';
    timed.fullscreenNote = '';
    try {
      const data = JSON.parse(localStorage.getItem(timedCacheKey()));
      timed.run = timedReadRun(data?.run);
      if (Number.isFinite(data?.offset)) {
        timed.time = Date.now() + data.offset;
        timed.anchor = performance.now();
      }
      if (data?.hints && typeof data.hints === 'object') timed.hints = data.hints;
    } catch {}
  }
  timed.note = '';
  if (initialStatus) {
    try {
      timedAcceptRun(initialStatus);
      timedUpdate();
      return;
    } catch {}
  }
  timedUpdate();
  void timedRequest('status');
}

async function timedRequest(action) {
  if (!timed.account || cloud.expired || timed.syncing || timed.pending === 'finish') return;
  if (action === 'start' && timedPhase() !== 'ready') return;
  if (action === 'restart' && timedPhase() !== 'complete') return;
  if (action === 'finish' && !timedCanWork()) return;
  const enteringPractice = action === 'start' || action === 'restart';
  const attempt = timed.run?.attempt;
  timed.syncing = true;
  if (action !== 'status') timed.pending = action;
  timed.note = '';
  timedUpdate();
  if (action !== 'status') controls();
  try {
    if (enteringPractice && !await timedEnterFullscreen()) return;
    const data = await labRequest('timed-practice-' + action, {
      ...((action === 'restart' || action === 'finish') ? {attempt} : {}),
      ...(action !== 'finish' && !timed.hintBank ? {includeHintBank: true} : {}),
    });
    timedAcceptRun(data);
  } catch (error) {
    timed.note = error.status === 401
      ? '다시 실습 계정에 연결해 주세요.'
      : '서버 연결을 확인한 뒤 다시 시도해 주세요.';
  } finally {
    timed.syncing = false;
    if (timed.pending === action) timed.pending = null;
    if (enteringPractice && timedPhase() !== 'active') timedExitFullscreen();
    timedUpdate();
    if (action !== 'status') controls();
  }
}

function timedAnswerKey(id, lang) {
  return lang === 'python' ? id : lang + ':' + id;
}

function timedResult(p, lang) {
  const key = timedAnswerKey(p.id, lang);
  const code = saved.answers[key];
  if (typeof code !== 'string') return null;
  for (const record of [saved.timedResults?.[key], saved.passed[key]]) {
    if (record?.code === code && Number.isInteger(record.passed) && Number.isInteger(record.total)
        && record.total > 0 && record.passed >= 0 && record.passed <= record.total) return record;
  }
  return null;
}

function timedSolved(p, languages = timedLanguages) {
  return languages.some(lang => {
    const record = timedResult(p, lang);
    return record && record.passed === record.total;
  });
}

function timedRatio(p) {
  return Math.max(0, ...timedLanguages.map(lang => {
    const record = timedResult(p, lang);
    return record ? record.passed / record.total : 0;
  }));
}

function timedPoints(ratio) {
  return Math.round(1000 * ratio) / 10;
}

function timedTotalScore() {
  return timedPoints(problems.reduce((total, p) => total + timedRatio(p), 0) / problems.length);
}

function timedGradeText(passed, total) {
  return passed + '/' + total + '개 통과 · ' + timedPoints(passed / total) + '점 / 100점';
}

function timedHasAnswer(p, lang) {
  const code = saved.answers[timedAnswerKey(p.id, lang)];
  return typeof code === 'string' && code.trim() !== '' && code.trim() !== starter(p, lang).trim();
}

function timedMove(i) {
  if (busy || !problems[i] || (timedPhase() === 'active' && !timedCanWork())) return;
  moveToProblem(i);
  window.scrollTo(0, 0);
  $('title').focus({preventScroll: true});
}

function timedConfirmSubmit() {
  if (!timedCanWork() || $('timed-end').disabled) return;
  const written = $('timed-progress').value;
  timedText('timed-confirm-count', '작성한 문항은 ' + written + '개, 미작성 문항은 ' + (15 - written) + '개입니다.');
  $('timed-end-confirm').showModal();
}

function timedRefreshProgress() {
  if (!timedMode || !problems.length) return;
  const nav = $('timed-questions');
  if (!nav.children.length) {
    for (const [i, p] of problems.entries()) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = String(i + 1).padStart(2, '0');
      button.title = p.displayId + ' · ' + p.title;
      button.onclick = () => timedMove(i);
      nav.append(button);
    }
  }
  let written = 0;
  let solved = 0;
  for (const [i, p] of problems.entries()) {
    const passed = timedSolved(p);
    const answered = passed || timedLanguages.some(lang => timedResult(p, lang) || timedHasAnswer(p, lang));
    if (answered) written++;
    if (passed) solved++;
    const button = nav.children[i];
    button.classList.toggle('answered', answered);
    button.classList.toggle('passed', passed);
    button.setAttribute('aria-current', i === index ? 'step' : 'false');
    button.setAttribute('aria-label', (i + 1) + '번 문항 · ' + p.displayId + ' · ' +
      (passed ? '채점 통과' : answered ? '작성' : '미작성'));
  }
  const p = problems[index];
  timedText('timed-question-label', '문제 ' + (index + 1) + ' / 15 · ' + p.chapter + '장 ' + p.examOrder + '번');
  const record = timedResult(p, language);
  const score = $('timed-problem-score');
  score.hidden = !record;
  if (record) timedText('timed-problem-score', (record.total === p.tests.length ? '' : '이전 채점 · ')
    + timedGradeText(record.passed, record.total));
  const totalScore = '총점 ' + timedTotalScore() + '점 / 100점';
  timedText('timed-score', totalScore);
  timedText('timed-receipt-score', totalScore);
  $('timed-progress').value = written;
  timedText('timed-answered', written + ' / 15 작성');
  timedText('timed-solved', solved + ' / 15 해결');
  timedText('timed-receipt-count', '작성 ' + written + ' / 15문항 · 해결 ' + solved + ' / 15문항');
}

function timedText(id, value) {
  const node = $(id);
  if (node.textContent !== value) node.textContent = value;
}

function timedHintDelay() {
  const next = Math.max(timed.nextAttempt, timedSharedHintSlot(), Date.parse(timed.run?.nextHintAt) || 0);
  return Math.max(0, Math.ceil((next - timedNow()) / 1000));
}

function timedFullscreenSupported() {
  return Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen);
}

function timedExitFullscreen() {
  if (timedInFullscreen()) document.exitFullscreen().catch(() => {});
}

async function timedEnterFullscreen() {
  if (timedInFullscreen()) return true;
  if (!timedFullscreenSupported() || timed.enteringFullscreen) return false;
  timed.enteringFullscreen = true;
  timed.fullscreenNote = '';
  timedUpdate();
  try {
    await document.documentElement.requestFullscreen();
    if (timedPhase() !== 'active' && timed.pending !== 'start' && timed.pending !== 'restart') {
      timedExitFullscreen();
      return false;
    }
    return timedInFullscreen() && !document.hidden;
  } catch {
    timed.fullscreenNote = '전체 화면을 열지 못했습니다. 브라우저에서 전체 화면을 허용한 뒤 다시 눌러 주세요.';
    return false;
  } finally {
    timed.enteringFullscreen = false;
    timedUpdate();
    controls();
  }
}

function timedUpdateFullscreen(active) {
  const supported = timedFullscreenSupported();
  const note = supported ? timed.fullscreenNote : timedFullscreenBrowserNote;
  timedText('timed-focus-note', note);
  $('timed-focus-note').hidden = !note;
  $('timed-focus-enter').disabled = !supported || timed.enteringFullscreen;
  const dialog = $('timed-focus-dialog');
  if (active && !timedInFullscreen()) {
    for (const id of ['timed-end-confirm', 'judge-reminder']) {
      if ($(id).open) $(id).close();
    }
    if (!dialog.open && !$('account-dialog').open) dialog.showModal();
  } else if (dialog.open) {
    dialog.close();
  }
}

function timedReviewResult() {
  if (!timedMode || timedPhase() !== 'complete' || !timed.reviewing) return;
  const p = problems[index];
  const record = timedResult(p, language);
  if (record) {
    setResult('저장된 채점 결과 · ' + timedGradeText(record.passed, record.total),
      record.passed === record.total ? 'success' : '');
  } else {
    setResult(timedHasAnswer(p, language) ? '현재 답안의 채점 기록이 없습니다.' : '이 언어로 작성한 답안이 없습니다.');
  }
  $('execution-results').open = true;
}

function timedUpdate() {
  if (!timedMode) return;
  const phase = timedPhase();
  const active = phase === 'active';
  const working = timedCanWork();
  const fullscreenSupported = timedFullscreenSupported();
  const p = problems[index];
  const key = p ? timedAnswerKey(p.id, language) : '';
  const student = cloud.expired ? null : cloud.session?.student;
  timedText('timed-identity', student
    ? student.section + '분반 · ' + student.student_no + ' ' + student.name + ' · 6~10장'
    : '6~10장 · 15문항');
  $('timed-start').hidden = phase !== 'ready';
  $('timed-start').disabled = timed.syncing || !fullscreenSupported;
  $('timed-end').hidden = !active;
  $('timed-end').disabled = busy || timed.syncing || !working;
  $('timed-receipt').hidden = phase !== 'complete';
  $('timed-restart').disabled = timed.syncing || !fullscreenSupported;
  const note = timed.note || ({
    connect: '반·학번·이름으로 실습 계정에 연결하세요.',
    ready: !fullscreenSupported ? timedFullscreenBrowserNote : timed.fullscreenNote
      || '전체 화면으로 전환하면 연습이 시작됩니다. 6~10장 15문항을 시간제한 없이 풀 수 있습니다.',
    active: '',
    complete: fullscreenSupported ? timed.fullscreenNote : timedFullscreenBrowserNote,
  })[phase];
  timedText('timed-run-note', note);
  $('timed-run-note').hidden = !note;

  const navigationLocked = busy || (active && !working);
  $('timed-questions').inert = navigationLocked;
  $('timed-previous').disabled = navigationLocked || index === 0;
  $('timed-next').disabled = navigationLocked || (index === problems.length - 1 && (!active || timed.syncing));
  timedText('timed-next', index === problems.length - 1 && active ? '검토하고 제출 →' : '다음 문항 →');

  if (phase !== timed.lastPhase) {
    const wasActive = timed.lastPhase === 'active';
    timed.lastPhase = phase;
    document.body.dataset.timedPhase = phase;
    if (phase !== 'complete' && timed.reviewing) timedToggleReview();
    if (phase === 'complete') {
      if ($('timed-end-confirm').open) $('timed-end-confirm').close();
      if ($('timed-focus-dialog').open) $('timed-focus-dialog').close();
      if (busy && worker) {
        worker.terminate();
        clearTimeout(timer);
        busy = ready = false;
        job = null;
      }
      setResult('연습이 끝났습니다. 답안과 채점 결과를 내려받을 수 있습니다.');
      timedText('timed-receipt-note', '연습을 마쳤습니다. 답안과 채점 결과를 확인하거나 저장한 답안으로 다시 연습할 수 있습니다.');
      window.scrollTo(0, 0);
      if (wasActive) $('timed-receipt-title').focus({preventScroll: true});
    }
    if (wasActive && !active) timedExitFullscreen();
    if (working) requestAnimationFrame(() => editor?.refresh());
    controls();
  }
  timedUpdateFullscreen(active);
  const request = timed.hintRequest;
  const hint = (request?.key === key ? request.preview : null) || timed.hints[key];
  const solved = p && timedSolved(p, [language]);
  const timeLeft = timedHintDelay();
  const question = $('timed-hint-question');
  if (timed.questionKey !== key) {
    timed.questionKey = key;
    question.value = '';
  }
  $('timed-hint-ask').hidden = Boolean(solved) || phase === 'complete';
  question.disabled = !working || timed.pending === 'hint';
  $('timed-hint-request').disabled = !working || !p || solved || !!timed.pending
    || timed.syncing || !navigator.onLine || timeLeft > 0;
  timedText('timed-hint-request', question.value.trim() ? 'AI에 질문하기' : '한 줄 힌트 받기');
  timedText('timed-hint-caption', solved ? '채점 통과' : hint?.source === 'basic' ? '기본 한 줄 힌트'
    : hint?.answeredQuestion ? 'AI 질문 답변' : '한 줄 힌트');
  const hintText = phase === 'complete' ? '연습이 끝났습니다.'
    : !active ? '연습을 시작하면 한 줄 힌트를 요청할 수 있습니다.'
    : solved ? '현재 코드가 전체 검사를 통과했습니다.'
    : hint?.hint || '막힐 때 한 줄 힌트를 받거나 질문을 적어 AI에 물어보세요.';
  timedText('timed-hint', hintText);
  $('timed-hint-example').hidden = !active || solved || !hint?.syntax;
  timedText('timed-hint-syntax', hint?.syntax || '');
  timedText('timed-hint-next', !active || solved ? '' : request && !request.preview
    ? (request.question ? 'AI가 답변을 준비하고 있습니다.' : '힌트를 준비하고 있습니다.')
    : !navigator.onLine ? '인터넷 연결을 확인해 주세요.'
    : timeLeft ? '다시 요청하기까지 ' + timeLeft + '초' : timed.hintNote);
}

function timedToggleReview() {
  timed.reviewing = timedPhase() === 'complete' && !timed.reviewing;
  document.body.classList.toggle('timed-reviewing', timed.reviewing);
  $('timed-review').setAttribute('aria-expanded', String(timed.reviewing));
  timedText('timed-review', timed.reviewing ? '문항별 답안 접기' : '문항별 답안 확인');
  if (timed.reviewing) {
    timedReviewResult();
    editor?.refresh();
    $('title').focus();
  }
}

function timedEvidence(p, code) {
  if (lastHintRun?.pid !== p.id || lastHintRun.language !== language || lastHintRun.code !== code) {
    return {execution: 'none', line: null};
  }
  try {
    const run = JSON.parse(lastHintRun.execution);
    return {execution: run.error || run.diagnostics?.length ? 'error' : 'partial',
      line: run.diagnostics?.[0]?.line ?? null};
  } catch {
    return {execution: 'none', line: null};
  }
}

function timedBasicHint(problem, execution, previous) {
  const hints = timed.hintBank?.problems[problem];
  if (!hints?.length) return null;
  const next = Number.isInteger(previous) && previous >= 0 && previous < hints.length
    ? (previous + 1) % hints.length : 0;
  const hintId = execution === 'error' ? hints.length : next;
  const tip = hintId === hints.length ? timed.hintBank.error : hints[hintId];
  return {hint: tip.hint, syntax: tip.syntax[language], hintId, source: 'basic'};
}

async function timedRequestHint() {
  if (!timedCanWork() || timed.pending || timed.syncing || !navigator.onLine || timedHintDelay()) return;
  const p = problems[index];
  if (!p || timedSolved(p, [language])) return;
  const code = getCode();
  const key = timedAnswerKey(p.id, language);
  const question = $('timed-hint-question').value.trim();
  const evidence = timedEvidence(p, code);
  const previous = timed.hints[key]?.hintId;
  const attempt = timed.run.attempt;
  const preview = question ? null : timedBasicHint(p.id, evidence.execution, previous);
  const request = {key, question, preview};
  timed.hintNote = '';
  timed.hintRequest = request;
  timed.pending = 'hint';
  timedHoldHintSlot(timedNow() + 20_000);
  timedUpdate();
  try {
    const data = await labRequest('timed-practice-hint', {
      trigger: 'click', problem: p.id, language, attempt, ...evidence, previous, ...(question ? {code, question} : {}),
    }, cloud.session.token, {signal: AbortSignal.timeout(45_000)});
    if (timed.hintRequest !== request) return;
    timedAcceptRun(data);
    if (timed.run?.attempt !== attempt) return;
    const next = Date.parse(data.nextHintAt);
    if (Number.isFinite(next)) timedHoldHintSlot(next);
    if (data.state === 'claimed' && typeof data.hint === 'string' && data.hint.length <= 160
      && ['openai', 'basic'].includes(data.source) && Number.isInteger(data.hintId)) {
      const syntax = typeof data.syntax === 'string' && data.syntax.length <= 120 ? data.syntax : '';
      timed.hints[key] = {hint: data.hint, syntax, hintId: data.hintId, source: data.source,
        answeredQuestion: Boolean(question) && data.answeredQuestion === true};
      timedSaveSession();
    }
  } catch (error) {
    if (timed.hintRequest === request) {
      if (error.retryAfter) timedHoldHintSlot(timedNow() + Math.max(20, error.retryAfter) * 1000);
      timed.hintNote = question ? '답변을 받지 못했습니다. 다시 눌러 주세요.'
        : '힌트 요청을 확인하지 못했습니다. 다시 눌러 주세요.';
    }
  } finally {
    if (timed.hintRequest === request) {
      timed.hintRequest = null;
      if (timed.pending === 'hint') timed.pending = null;
      timedUpdate();
    }
  }
}

function timedRecordResult(attempt, report) {
  if (attempt.mode !== 'judge') return;
  const key = timedAnswerKey(attempt.pid, attempt.language);
  saved.timedResults = {...saved.timedResults, [key]: {
    code: attempt.code, passed: report.passed || 0, total: report.total || problems[attempt.index].tests.length,
    at: new Date().toISOString(),
  }};
  persist();
  timedRefreshProgress();
}

function timedDownload() {
  const answers = problems.map(p => ({
    problem: p.displayId, title: p.title, solved: timedSolved(p), score: timedPoints(timedRatio(p)),
    answers: Object.fromEntries(timedLanguages.flatMap(lang => {
      const key = timedAnswerKey(p.id, lang);
      const code = saved.answers[key];
      if (typeof code !== 'string') return [];
      const tested = timedResult(p, lang);
      return [[lang, {code, result: tested ? {passed: tested.passed, total: tested.total, at: tested.at,
        score: timedPoints(tested.passed / tested.total)} : null}]];
    })),
  }));
  const file = new Blob([JSON.stringify({
    practice: '실전 코딩 연습', student: saved.student, run: timed.run,
    solved: answers.filter(p => p.solved).length, total: 15, score: timedTotalScore(), answers,
  }, null, 2)], {type: 'application/json'});
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = '알고리즘_실전코딩연습.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function initTimedPractice() {
  if (!timedMode) return;
  document.body.classList.add('timed-mode');
  document.title = '알고리즘 실전 코딩 연습 · 대전대학교';
  document.querySelector('main > aside').prepend($('timed-navigation-template').content.cloneNode(true));
  $('timed-panel').hidden = $('timed-hint-panel').hidden = false;
  $('timed-question-label').hidden = $('timed-question-footer').hidden = false;
  $('timed-example-note').hidden = false;
  $('sample').textContent = '▷ 공개 예시 모두 실행';
  $('timed-code-jump').hidden = false;
  $('timed-code-jump').onclick = () => document.querySelector('.coding').scrollIntoView({block: 'start'});
  document.querySelector('#timed-panel .timed-run-actions').append($('cloud-logout'));
  $('title').tabIndex = -1;
  const runtime = document.createElement('div');
  runtime.id = 'timed-runtime';
  runtime.append($('engine'), $('retry'));
  document.querySelector('.editor-toolbar').after(runtime);
  $('timed-start').onclick = () => timedRequest('start');
  $('timed-restart').onclick = () => timedRequest('restart');
  $('timed-end').onclick = timedConfirmSubmit;
  $('timed-return').onclick = () => $('timed-end-confirm').close();
  $('timed-confirm-end').onclick = () => {
    $('timed-end-confirm').close();
    void timedRequest('finish');
  };
  $('timed-download').onclick = timedDownload;
  $('timed-review').onclick = timedToggleReview;
  $('timed-focus-enter').onclick = timedEnterFullscreen;
  $('timed-focus-dialog').addEventListener('cancel', event => event.preventDefault());
  document.addEventListener('fullscreenchange', () => {
    timedUpdate();
    controls();
    if (timedCanWork()) editor?.refresh();
  });
  $('timed-previous').onclick = () => timedMove(index - 1);
  $('timed-next').onclick = () => {
    if (index === problems.length - 1) timedConfirmSubmit();
    else timedMove(index + 1);
  };
  $('timed-hint-request').onclick = timedRequestHint;
  $('timed-hint-question').addEventListener('input', timedUpdate);
  [...$('chapter').options].filter(option => Number(option.value) < 6).forEach(option => option.remove());
  $('account-description').textContent = '실습 계정을 연결한 뒤 시간제한 없이 연습할 수 있습니다.';
  $('account-help').textContent = '같은 브라우저에서 답안을 이어서 풀 수 있습니다. AI에 질문할 때 현재 코드와 입력한 질문이 OpenAI로 전송됩니다.';
  $('account-submit').textContent = '실습 계정 연결';
  timedUpdate();
  setInterval(timedUpdate, 500);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && timedIsActive()) timedExitFullscreen();
    if (!document.hidden && timed.account) void timedRequest('status');
    timedUpdate();
    controls();
  });
  window.addEventListener('online', () => timedRequest('status'));
  window.addEventListener('storage', event => {
    if (event.key === timedHintSlotKey()) timedUpdate();
    if (event.key === timedCacheKey() && event.newValue) {
      try {
        timedApplyRun(timedReadRun(JSON.parse(event.newValue).run));
      } catch {}
      timedUpdate();
    }
  });
}
