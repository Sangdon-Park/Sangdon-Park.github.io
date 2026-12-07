const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '../../..');
const chrome = process.env.ALGOLAB_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const types = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json'};
const student = {id: 'timed-qa-only', section: '01', student_no: '00000000', name: '로컬검증'};
const normalKey = 'dju-algorithm-lab-v1:account:' + student.id;
const localClassroom = 'https://tltrbkttwzvwghaplurl.supabase.co/functions/v1/algorithm-lab';
const questionIds = ['6-1', '6-2', '6-3', '7-1', '7-2', '7-3', '8-1', '8-2', '8-3', '9-1',
  '9-2', '9-3', '10-1', '10-2', '10-3'];
const answer = 'def sum_to_n(n):\n    return n * (n + 1) // 2';
const partialAnswer = 'def sum_to_n(n):\n    return n';
const hintQuestion = '배열을 0으로 초기화하려면 어떻게 써요?';
const hintReply = '리스트에 0을 넣고 곱셈으로 필요한 만큼 반복하면 됩니다.';

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1');
  const pathname = decodeURIComponent(url.pathname);
  const filename = path.resolve(root, '.' + pathname + (pathname.endsWith('/') ? 'index.html' : ''));
  if (!filename.startsWith(root + path.sep)) return response.writeHead(403).end();
  try {
    response.writeHead(200, {'Content-Type': (types[path.extname(filename)] || 'application/octet-stream') + '; charset=utf-8'});
    response.end(await fs.readFile(filename));
  } catch {
    if (!response.headersSent) response.writeHead(404);
    response.end();
  }
});

async function run() {
  const {timedHintBank} = await import('../supabase/functions/algorithm-lab/timed-hints.mjs');
  const {chooseTimedHint} = await import('../supabase/functions/algorithm-lab/timed-practice.mjs');
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = process.env.ALGOLAB_TIMED_QA_BASE || 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({headless: true, executablePath: chrome});
  const context = await browser.newContext({viewport: {width: 1240, height: 900}, acceptDownloads: true});
  const page = await context.newPage();
  const browserErrors = [];
  const actions = [];
  const hintRequests = [];
  const runHistory = new Map();
  const restoreRequests = [];
  let now = Date.parse('2026-12-07T10:00:00+09:00');
  let started, finished, next, attempt, answerAttempt;
  let rejectFirstFreshStart = true;
  let releaseBasic, releaseQuestion, releaseStarter, releaseStarterDetail;
  const basicResponse = new Promise(resolve => { releaseBasic = resolve; });
  const questionResponse = new Promise(resolve => { releaseQuestion = resolve; });
  const starterResponse = new Promise(resolve => { releaseStarter = resolve; });
  const starterDetailResponse = new Promise(resolve => { releaseStarterDetail = resolve; });
  const iso = time => time == null ? null : new Date(time).toISOString();
  const makeState = (state = !started ? 'ready' : finished ? 'complete' : 'active') => ({
    state, serverNow: iso(now), attempt, answerAttempt, startedAt: iso(started), finishedAt: iso(finished), nextHintAt: iso(next),
  });
  const addRun = () => runHistory.set(attempt, {attempt, answerAttempt, startedAt: iso(started),
    finishedAt: null, score: null, solved: null});
  page.on('pageerror', error => browserErrors.push(error.message));
  try {
    await context.route(localClassroom, async route => {
      const body = route.request().postDataJSON();
      actions.push(body.action);
      if (body.action === 'admin-login') {
        if (body.password !== 'admin-browser-only') return route.fulfill({status:401,json:{error:'비밀번호를 확인하세요.'}});
        return route.fulfill({json:{token:'admin-fixture'}});
      }
      if (body.action === 'admin-timed-dashboard') {
        assert.equal(route.request().headers().authorization, 'Bearer admin-fixture');
        const attempts = [...runHistory.values()].reverse();
        return route.fulfill({json:{updated_at:iso(now),students:[
          {...student, attempts},
          {id:'active', section:'01', name:'진행학생', student_no:'10000001',
            attempts:[{attempt:1, answerAttempt:1, startedAt:iso(now), finishedAt:null, score:null, solved:null}]},
          {id:'legacy', section:'02', name:'이전학생', student_no:'20000001',
            attempts:[{attempt:1, answerAttempt:1, startedAt:iso(now-4000), finishedAt:iso(now-2000), score:null, solved:null}]},
          {id:'no-run', section:'02', name:'미시작학생', student_no:'20000002', attempts:[]},
        ]}});
      }
      if (body.action === 'enter' || body.action === 'state') {
        if (body.action === 'enter') {
          assert.equal(body.mode, 'timed');
          assert.match(route.request().headers()['content-type'], /^text\/plain/i);
        }
        return route.fulfill({json: {token: 'browser-test', student, drafts: [], passed: [], problemTotals: {},
          timedState: {...makeState(), hintBank: timedHintBank}}});
      }
      if (body.action === 'timed-practice-start' && !started) {
        started = now;
        attempt = answerAttempt = 1;
        next = now;
        addRun();
      }
      if (['timed-practice-restart', 'timed-practice-restart-fresh'].includes(body.action)) {
        assert.equal(body.attempt, attempt);
        assert.equal(body.answerAttempt, answerAttempt);
        assert.ok(finished);
        if (body.action.endsWith('-fresh') && rejectFirstFreshStart) {
          rejectFirstFreshStart = false;
          return route.fulfill({status:503,json:{error:'Temporary service error'}});
        }
        started = now;
        finished = undefined;
        attempt++;
        if (body.action.endsWith('-fresh')) answerAttempt = attempt;
        addRun();
      }
      if (body.action === 'timed-practice-finish') {
        assert.equal(body.attempt, attempt);
        assert.equal(body.answerAttempt, answerAttempt);
        finished = now;
        const expected = [{score:6.7,solved:1},{score:1.7,solved:0},{score:0,solved:0}];
        assert.deepEqual(body.result, expected[attempt-1]);
        assert.equal(Object.hasOwn(body, 'answers'), false);
        Object.assign(runHistory.get(attempt), {finishedAt: iso(finished), ...body.result});
        return route.fulfill({json:{...makeState(), scoreSaved:true}});
      }
      if (body.action === 'timed-practice-restore-scores') {
        restoreRequests.push(body.scores);
        let restored = 0;
        for (const score of body.scores) {
          assert.deepEqual(Object.keys(score).sort(), ['answerAttempt','attempt','finishedAt','score','solved','startedAt']);
          const run = runHistory.get(score.attempt);
          if (run && run.score === null && run.startedAt === score.startedAt && run.finishedAt === score.finishedAt
              && run.answerAttempt === score.answerAttempt) {
            Object.assign(run,{score:score.score,solved:score.solved});
            restored++;
          }
        }
        return route.fulfill({json:{saved:restored}});
      }
      if (body.action === 'timed-practice-hint') {
        hintRequests.push(body);
        assert.equal(body.attempt, attempt);
        assert.equal(body.answerAttempt, answerAttempt);
        assert.equal(body.trigger, 'click');
        assert.doesNotMatch(JSON.stringify(body), /학번|로컬검증|00000000/);
        assert.ok(now >= next && !finished);
        next = now + 10_000;
        const count = hintRequests.length;
        if (count === 2) {
          assert.equal(body.problem, 'F06-01-v3');
          assert.equal(body.language, 'python');
          assert.equal(body.question, hintQuestion);
          assert.equal(body.code, answer);
          await questionResponse;
          return route.fulfill({json: {...makeState('claimed'), hintId: 0, source:'openai',
            hint: hintReply, syntax: 'values = [0] * n', answeredQuestion: true}});
        }
        assert.equal(body.question, undefined);
        assert.equal(body.code, undefined);
        if (count === 1) await basicResponse;
        if (count === 4) await starterResponse;
        if (count === 5) await starterDetailResponse;
        const hint = await chooseTimedHint({
          input: {...body, previous: body.previous === undefined ? null : String(body.previous)},
          env: () => assert.fail('A basic hint must not read OpenAI settings.'),
        });
        return route.fulfill({json: {...makeState('claimed'), ...hint}});
      }
      return route.fulfill({json: {...makeState(),
        ...(body.includeHintBank ? {hintBank: timedHintBank} : {})}});
    });
    await context.route('**/js/site-analytics.js*', route => route.fulfill({contentType: 'text/javascript', body: ''}));
    if (!process.env.ALGOLAB_REAL_WORKER) {
      await context.route(/\/algorithm-lab\/worker\.js\?/, route => route.fulfill({contentType: 'text/javascript', body:
        'postMessage({type:"ready"}); onmessage=({data})=>{' +
        'const partial=data.code===' + JSON.stringify(partialAnswer) + ';' +
        'const rows=data.cases.map((t,i)=>({number:i+1,public:t.public,ok:!partial||i<2,input:String(t.args[0])}));' +
        'const send=()=>postMessage({type:"result",token:data.token,report:{passed:rows.filter(r=>r.ok).length,total:rows.length,rows}});' +
        'if(partial&&data.mode==="judge")setTimeout(send,700);else send();};'}));
    }
    await page.clock.install({time: new Date(now)});
    const advance = async ms => {
      now += ms;
      await page.clock.fastForward(ms);
    };
    const countHints = () => hintRequests.length;
    const fullscreen = () => page.waitForFunction(() => document.fullscreenElement === document.documentElement);
    const focusDialog = page.locator('#timed-focus-dialog[open]');
    const returnToFullscreen = async () => {
      await page.locator('#timed-focus-enter').click();
      await fullscreen();
      await focusDialog.waitFor({state: 'hidden'});
    };
    const question = number => page.locator('#timed-questions button').nth(number - 1);
    const colors = (locator, pseudo = null) => locator.evaluate((el, part) => {
      const style = getComputedStyle(el, part);
      return [style.backgroundColor, style.color, style.borderTopColor];
    }, pseudo);
    const examGreen = 'rgb(217, 249, 157)';
    const examInk = 'rgb(23, 34, 12)';
    const examLine = 'rgb(159, 189, 117)';

    await page.goto(base + '/algorithm-lab/?mode=timed');
    await page.locator('#account-dialog[open]').waitFor();
    assert.equal(await page.locator('#timed-teacher-entry').getAttribute('href'), 'admin.html?view=timed');
    assert.deepEqual(await colors(page.locator('html')), [examGreen, examInk, examInk]);
    assert.deepEqual(await colors(page.locator('#account-dialog')), [examGreen, examInk, examLine]);
    assert.equal((await colors(page.locator('#account-dialog'), '::backdrop'))[0], 'rgba(0, 0, 0, 0)');
    await page.locator('#account-number').fill(student.student_no);
    await page.locator('#account-name').fill(student.name);
    await page.locator('#account-submit').click();
    await page.locator('#timed-start:enabled').waitFor();
    const hintButton = page.locator('#timed-hint-request');
    const questionInput = page.locator('#timed-hint-question');
    assert.equal(await questionInput.getAttribute('placeholder'), null);
    assert.equal(await questionInput.inputValue(), '');
    assert.equal(await page.locator('main').isVisible(), false);
    assert.equal(await page.locator('#cloud-logout').isVisible(), true);
    assert.equal(await page.locator('#judge').isDisabled(), true);
    assert.equal(await hintButton.isDisabled(), true);
    await page.evaluate(([key]) => localStorage.setItem(key, 'normal-draft-sentinel'), [normalKey]);
    await page.evaluate(() => {
      Object.defineProperty(document, 'fullscreenEnabled', {configurable:true, value:false});
      timedUpdate();
    });
    assert.equal(await page.locator('#timed-start').isDisabled(), true);
    assert.match(await page.locator('#timed-run-note').innerText(), /전체 화면을 지원하는 브라우저/);
    await page.evaluate(() => {
      delete document.fullscreenEnabled;
      Object.defineProperty(document.documentElement, 'requestFullscreen', {configurable:true,
        value:() => Promise.reject(new Error('Fullscreen denied by the browser'))});
      timedUpdate();
    });
    await page.locator('#timed-start').click();
    await page.waitForFunction(() => document.getElementById('timed-run-note').textContent.includes('전체 화면을 열지 못했습니다'));
    assert.equal(actions.includes('timed-practice-start'), false);
    assert.equal(await page.locator('#timed-clock').count(), 0);
    await page.evaluate(() => { delete document.documentElement.requestFullscreen; });
    await page.locator('#timed-start').click();
    await page.locator('#timed-end').waitFor();
    await fullscreen();
    assert.equal(await page.locator('#timed-peer-review').isVisible(), false);
    assert.equal((await colors(page.locator('main')))[0], examGreen);
    assert.deepEqual(await colors(question(1)), [examInk, 'rgb(255, 255, 255)', examInk]);
    assert.deepEqual(await colors(question(2)), ['rgba(0, 0, 0, 0)', 'rgb(53, 72, 35)', examLine]);
    assert.deepEqual(await colors(page.locator('#examples pre').first()), ['rgb(236, 252, 203)', examInk, 'rgb(138, 169, 103)']);
    assert.deepEqual(await colors(page.locator('.CodeMirror')), ['rgb(240, 251, 218)', 'rgb(23, 33, 20)', 'rgb(130, 155, 88)']);
    assert.equal(await page.locator('#title').innerText(), '1부터 n까지의 합');
    assert.equal(await page.locator('#cloud-logout').isVisible(), false);
    assert.equal(await page.locator('.ai-hint-panel').isVisible(), false);
    assert.equal(await page.locator('#chapter').isVisible(), false);
    assert.deepEqual(await page.locator('#timed-questions button').evaluateAll(buttons =>
      buttons.map(button => button.title.split(' · ')[0])), questionIds);
    assert.deepEqual(await page.evaluate(() => ({
      count: problems.reduce((total, p) => total + p.tests.length, 0),
      exact: problems.every(p => practiceExamplesForProblem(p) === p.tests && p.tests.every(t => t.public)),
    })), {count:113, exact:true});
    assert.equal(await page.locator('#example-heading').innerText(), '입출력 예시 8개');
    assert.equal(await page.locator('#examples pre').count(), 8);
    await page.locator('.timed-remaining-examples summary').click();
    assert.equal(await page.locator('#examples pre').last().isVisible(), true);
    assert.equal(await question(1).getAttribute('aria-current'), 'step');
    await question(15).click();
    assert.match(await page.locator('#timed-question-label').innerText(), /문제 15 \/ 15 · 10장 3번/);
    await page.locator('#timed-next').click();
    await page.locator('#timed-end-confirm[open]').waitFor();
    assert.deepEqual(await colors(page.locator('#timed-end-confirm')), [examGreen, examInk, examLine]);
    assert.match(await page.locator('#timed-confirm-count').innerText(), /미작성 문항은 15개/);
    await page.locator('#timed-return').click();
    await page.locator('#timed-previous').click();
    assert.equal(await question(14).getAttribute('aria-current'), 'step');
    await question(1).click();

    await page.locator('#timed-end').click();
    await page.locator('#timed-end-confirm[open]').waitFor();
    await page.evaluate(() => document.exitFullscreen());
    await focusDialog.waitFor();
    assert.equal(await page.locator('#timed-end-confirm').isVisible(), false);
    assert.equal(await page.locator('main').isVisible(), false);
    assert.equal(await page.evaluate(() => editor.getOption('readOnly')), true);
    assert.equal(await page.locator('#judge').isDisabled(), true);
    assert.equal(await page.locator('#sample').isDisabled(), true);
    assert.equal(await hintButton.isDisabled(), true);
    assert.equal(await focusDialog.locator('button').count(), 1);
    await page.keyboard.press('Escape');
    assert.equal(await focusDialog.isVisible(), true);
    await page.evaluate(async () => {
      timedMove(2);
      run('judge');
      await timedRequestHint();
      await timedRequest('finish');
    });
    assert.equal(await page.evaluate(() => index), 0);
    assert.equal(actions.includes('timed-practice-finish'), false);
    await advance(2_000);
    assert.equal(await focusDialog.isVisible(), true);
    await returnToFullscreen();
    assert.equal(await page.locator('main').isVisible(), true);
    assert.equal(await page.evaluate(() => editor.getOption('readOnly')), false);
    assert.equal(countHints(), 0);
    await page.evaluate(code => editor.setValue(code), answer);
    assert.match(await question(1).getAttribute('aria-label'), /· 작성$/);
    assert.equal(await page.locator('#timed-answered').innerText(), '1 / 15 작성');
    await question(2).click();
    await question(1).evaluate(button => Promise.all(button.getAnimations().map(animation => animation.finished)));
    assert.deepEqual(await colors(question(1)), ['rgb(233, 235, 237)', 'rgb(48, 51, 57)', 'rgb(217, 221, 224)']);
    await question(1).click();
    await advance(1_000);
    assert.equal(countHints(), 0);
    await page.evaluate(() => localStorage.setItem(timedCacheKey() + ':hint-slot', String(Date.now() + 20_000)));
    assert.equal(await hintButton.isEnabled(), true);
    assert.equal(await hintButton.innerText(), '한 줄 힌트 받기');
    await hintButton.click();
    await page.waitForFunction(() => timed.hintRequest?.preview?.hintId === 0);
    assert.match(await page.locator('#timed-hint').innerText(), /total을 0으로 시작/);
    assert.equal(await page.locator('#timed-hint-syntax').innerText(), 'total = 0');
    releaseBasic();
    await page.waitForFunction(() => !timed.hintRequest);
    assert.equal(countHints(), 1);
    assert.equal(await hintButton.isDisabled(), true);
    await questionInput.fill(hintQuestion);
    assert.equal(await hintButton.innerText(), 'AI에 질문하기');
    await advance(9_000);
    assert.equal(await hintButton.isDisabled(), true);
    await advance(2_250);
    assert.equal(countHints(), 1, 'Cooldown completion must not request another hint.');
    assert.equal(await hintButton.isEnabled(), true);
    await hintButton.click();
    assert.equal(await page.locator('#timed-hint-next').innerText(), 'AI가 답변을 준비하고 있습니다.');
    assert.match(await page.locator('#timed-hint').innerText(), /total을 0으로 시작/);
    releaseQuestion();
    await page.waitForFunction(() => document.querySelector('#timed-hint-caption').textContent === 'AI 질문 답변');
    assert.equal(await page.locator('#timed-hint').innerText(), hintReply);
    assert.equal(await page.locator('#timed-hint-syntax').innerText(), 'values = [0] * n');
    assert.equal(countHints(), 2);
    await question(2).click();
    assert.equal(await questionInput.inputValue(), '');
    await question(1).click();
    await advance(11_250);
    await hintButton.click();
    await page.waitForFunction(() => !timed.hintRequest && timed.hints['F06-01-v3']?.hintId === 1);
    assert.equal(await page.locator('#timed-hint-caption').innerText(), '기본 한 줄 힌트');
    assert.equal(await page.locator('#timed-hint-syntax').innerText(), 'for i in range(1, n + 1):');
    assert.equal(countHints(), 3);

    await question(15).click();
    assert.equal(await questionInput.inputValue(), '');
    assert.equal(await page.evaluate(() => getCode() === starter(problems[index])), true);
    await advance(11_250);
    await hintButton.click();
    await page.waitForFunction(() => timed.hintRequest?.preview?.hintId === 0);
    assert.match(await page.locator('#timed-hint').innerText(), /current는 현재 비용.*새 비용이 8/);
    assert.equal(await page.locator('#timed-hint-syntax').textContent(), 'if candidate <= current:\n    return 1');
    releaseStarter();
    await page.waitForFunction(() => !timed.hintRequest);
    assert.equal(hintRequests.at(-1).execution, 'starter');
    await advance(9_000);
    assert.equal(await hintButton.isDisabled(), true);
    assert.equal(countHints(), 4);
    await advance(2_250);
    assert.equal(await hintButton.isEnabled(), true);
    await hintButton.click();
    await page.waitForFunction(() => timed.hintRequest?.preview?.hintId === 4);
    assert.equal(await page.locator('#timed-hint-caption').innerText(), '첫 줄 작성 예시');
    assert.match(await page.locator('#timed-hint').innerText(), /안내 주석 바로 아래.*공백 4칸.*return 1/);
    assert.equal(await page.locator('#timed-hint-syntax').textContent(), '    if candidate <= current:\n        return 1');
    assert.equal(await page.evaluate(() => getCode() === starter(problems[index])), true);
    releaseStarterDetail();
    await page.waitForFunction(() => !timed.hintRequest && timed.hints['F11-03']?.hintId === 4);
    assert.equal(hintRequests.at(-1).starterDetail, true);
    await page.evaluate(() => editor.setValue(
      'def accept_move(current, candidate, temp, u):\n    if candidate <= current:\n        return 1\n'));
    await advance(11_250);
    await hintButton.click();
    await page.waitForFunction(() => !timed.hintRequest);
    assert.equal(hintRequests.at(-1).execution, 'none');
    assert.equal(hintRequests.at(-1).starterDetail, undefined);
    assert.match(await page.locator('#timed-hint').innerText(), /온도가 0인 경우/);

    await page.evaluate(() => editor.setValue('  \n'));
    for (const lang of ['python', 'c', 'java']) {
      if (lang !== 'python') {
        await page.locator('#language').selectOption(lang);
        assert.equal(await page.evaluate(() => getCode() === starter(problems[index])), true);
      }
      await advance(11_250);
      await hintButton.click();
      await page.waitForFunction(() => !timed.hintRequest);
      const {problem, language, execution, previous} = hintRequests.at(-1);
      assert.deepEqual([problem, language, execution], ['F11-03', lang, 'starter']);
      if (lang === 'python') assert.equal(previous, 1);
      assert.match(await page.locator('#timed-hint').innerText(), /새 비용이 8/);
      assert.equal(await page.locator('#timed-hint-syntax').textContent(), lang === 'python'
        ? 'if candidate <= current:\n    return 1' : 'if (candidate <= current) return 1;');
      await advance(11_250);
      await hintButton.click();
      await page.waitForFunction(() => !timed.hintRequest);
      assert.equal(hintRequests.at(-1).starterDetail, true);
      assert.equal(await page.locator('#timed-hint-caption').innerText(), '첫 줄 작성 예시');
      assert.equal(await page.locator('#timed-hint-syntax').textContent(), lang === 'python'
        ? '    if candidate <= current:\n        return 1' : '    if (candidate <= current) {\n        return 1;\n    }');
      if (lang === 'python') assert.match(await page.locator('#timed-hint').innerText(), /초기화/);
    }
    assert.equal(countHints(), 12);
    await page.locator('#language').selectOption('python');
    await question(1).click();
    await page.evaluate(() => {
      const cache = JSON.parse(localStorage.getItem(timedCacheKey()));
      cache.run.deadlineAt = new Date(Date.now() - 1000).toISOString();
      delete cache.run.attempt;
      localStorage.setItem(timedCacheKey(), JSON.stringify(cache));
    });
    await page.reload();
    await page.locator('#timed-end').waitFor();
    await page.waitForFunction(() => Boolean(timed.hintBank?.problems['F06-01-v3']));
    await focusDialog.waitFor();
    assert.equal(await page.locator('main').isVisible(), false);
    assert.equal(await page.locator('#judge').isDisabled(), true);
    await returnToFullscreen();
    assert.equal(await page.evaluate(() => getCode()), answer);
    await page.locator('#judge:enabled').waitFor({timeout: 180_000});
    await page.evaluate(code => editor.setValue(code), partialAnswer);
    await page.locator('#sample').click();
    await page.waitForFunction(() => document.getElementById('result').textContent.includes('공개 예시 2/8개 통과'));
    assert.equal(await page.locator('#case-results p').count(), 8);
    assert.equal(await page.locator('#timed-problem-score').isVisible(), false);
    assert.equal(await page.locator('#timed-score').innerText(), '총점 0점 / 100점');
    await page.locator('#judge').click();
    if (!process.env.ALGOLAB_REAL_WORKER) {
      assert.equal(await page.evaluate(() => busy), true);
      await page.evaluate(() => document.exitFullscreen());
      await focusDialog.waitFor();
      await page.waitForFunction(() => saved.timedResults?.['F06-01-v3']?.passed === 2);
      assert.equal(await page.locator('main').isVisible(), false);
      await returnToFullscreen();
    }
    await page.waitForFunction(() => document.getElementById('timed-problem-score').textContent.includes('25점 / 100점'));
    assert.equal(await page.locator('#timed-score').innerText(), '총점 1.7점 / 100점');
    await question(2).click();
    await question(1).click();
    assert.equal(await page.locator('#timed-problem-score').innerText(), '2/8개 통과 · 25점 / 100점');
    await page.evaluate(code => editor.setValue(code), answer);
    await page.locator('#judge').click();
    await page.waitForFunction(() => document.querySelector('#timed-solved').textContent === '1 / 15 해결');
    assert.equal(await page.locator('#timed-problem-score').innerText(), '8/8개 통과 · 100점 / 100점');
    assert.equal(await page.locator('#timed-score').innerText(), '총점 6.7점 / 100점');
    assert.match(await question(1).getAttribute('aria-label'), /채점 통과$/);
    await page.setViewportSize({width: 390, height: 844});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2));
    await page.locator('#timed-code-jump').click();
    assert.ok((await page.locator('.coding').boundingBox()).y < 150);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    assert.equal(Math.round((await page.locator('#timed-panel').boundingBox()).y), 0);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', {configurable:true, value:true});
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await focusDialog.waitFor();
    assert.equal(await page.evaluate(() => document.fullscreenElement), null);
    await page.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    assert.equal(await focusDialog.isVisible(), true);
    const threeHours = 3 * 60 * 60 * 1000;
    await advance(threeHours);
    assert.equal(await page.evaluate(() => timedPhase()), 'active');
    assert.equal(await focusDialog.isVisible(), true);
    assert.equal(await page.locator('#timed-receipt').isVisible(), false);
    await returnToFullscreen();
    await page.locator('#timed-end:enabled').click();
    await page.locator('#timed-confirm-end').click();
    await page.locator('#timed-download').waitFor();
    assert.equal(await page.locator('#timed-peer-review').isVisible(), true);
    assert.equal(await page.locator('#timed-peer-review').getAttribute('href'),'peer-review.html?mode=timed&new=1');
    await page.waitForFunction(() => !document.fullscreenElement);
    assert.equal(actions.filter(action => action === 'timed-practice-finish').length, 1);
    assert.equal((await colors(page.locator('#timed-receipt')))[0], examGreen);
    assert.equal(await page.locator('#timed-receipt-title').innerText(), '수고 많으셨습니다.');
    assert.match(await page.locator('#timed-receipt-note').innerText(), /처음부터 새로 풀/);
    assert.equal(await page.locator('#timed-clock').count(), 0);
    assert.equal(await page.locator('#judge').isDisabled(), true);
    assert.equal(await hintButton.isDisabled(), true);
    assert.equal(countHints(), 12);
    const download = page.waitForEvent('download');
    await page.locator('#timed-download').click();
    const report = JSON.parse(await fs.readFile(await (await download).path(), 'utf8'));
    assert.equal(report.practice, '실전 코딩 연습');
    assert.equal(report.run.attempt, 1);
    assert.ok(Date.parse(report.run.finishedAt) - Date.parse(report.run.startedAt) >= threeHours);
    assert.equal(Object.hasOwn(report.run, 'deadlineAt'), false);
    assert.equal(report.total, 15);
    assert.equal(report.solved, 1);
    assert.equal(report.score, 6.7);
    assert.equal(report.answers[0].score, 100);
    assert.equal(report.answers[0].answers.python.result.score, 100);
    assert.equal(report.answers[0].answers.python.code, answer);
    await page.locator('#timed-review').click();
    assert.match(await page.locator('#result').innerText(), /저장된 채점 결과/);
    assert.equal(await page.evaluate(() => editor.getOption('readOnly')), true);
    assert.equal(await hintButton.isVisible(), false);
    await question(2).click();
    assert.match(await page.locator('#result').innerText(), /작성한 답안이 없습니다/);
    await page.locator('#timed-review').click();
    assert.equal(await page.locator('main').isVisible(), false);

    await page.evaluate(() => {
      localStorage.removeItem(timedSubmissionPrefix() + '1');
      const old = JSON.parse(localStorage.getItem(timedCacheKey()));
      delete old.run.answerAttempt;
      localStorage.setItem(timedCacheKey(), JSON.stringify(old));
    });
    Object.assign(runHistory.get(1), {score:null, solved:null});
    await page.reload();
    await page.locator('#timed-submissions').waitFor();
    await page.waitForFunction(() => timed.syncedScores.has(1));
    assert.ok(restoreRequests.some(records => records.some(item => item.attempt === 1 && item.score === 6.7)));
    assert.equal(runHistory.get(1).score, 6.7);
    await page.locator('#timed-restart:enabled').click();
    await fullscreen();
    await page.waitForFunction(() => timed.run.attempt === 2 && timedCanWork());
    assert.equal(actions.filter(action => action === 'timed-practice-restart').length, 1);
    await question(1).click();
    assert.equal(await page.evaluate(() => getCode()), answer);
    assert.equal(await page.locator('#timed-score').innerText(), '총점 6.7점 / 100점');
    await page.evaluate(run => timedAcceptRun({...run, state:'complete', serverNow:new Date().toISOString()}), report.run);
    assert.equal(await page.evaluate(() => timedCanWork()), true);
    await page.evaluate(code => editor.setValue(code), partialAnswer);
    assert.equal(await page.evaluate(() => getCode()), partialAnswer);
    await page.locator('#judge:enabled').click();
    await page.waitForFunction(() => document.getElementById('timed-score').textContent.includes('1.7점'));
    await page.locator('#timed-end:enabled').click();
    await page.locator('#timed-confirm-end').click();
    await page.locator('#timed-receipt').waitFor();
    await page.waitForFunction(() => !document.fullscreenElement);
    assert.equal(actions.filter(action => action === 'timed-practice-finish').length, 2);

    await page.locator('#timed-restart-fresh:enabled').click();
    await page.waitForFunction(() => !timed.syncing && !document.fullscreenElement && timed.note.includes('서버 연결'));
    assert.equal(await page.evaluate(() => timed.run.attempt), 2);
    assert.equal(await page.evaluate(() => getCode()), partialAnswer);
    await page.locator('#timed-restart-fresh:enabled').click();
    await fullscreen();
    await page.waitForFunction(() => timed.run.attempt === 3 && timedCanWork());
    assert.equal(await page.evaluate(() => timed.run.answerAttempt), 3);
    assert.equal(await page.evaluate(() => index), 0);
    assert.equal(await page.evaluate(() => getCode() === starter(problems[0])), true);
    assert.deepEqual(await page.evaluate(() => saved.answers), {});
    assert.equal(await page.locator('#timed-score').innerText(), '총점 0점 / 100점');
    assert.equal(await page.locator('#timed-answered').innerText(), '0 / 15 작성');
    await page.reload();
    await focusDialog.waitFor();
    await returnToFullscreen();
    assert.equal(await page.evaluate(() => getCode() === starter(problems[0])), true);
    await page.locator('#timed-submissions').click();
    await page.locator('#timed-submissions-dialog[open]').waitFor();
    assert.equal(await page.locator('#timed-submission-select option').count(), 2);
    assert.match(await page.locator('#timed-submission-summary').innerText(), /총점 1\.7점/);
    await page.locator('#timed-submission-select').selectOption('1');
    assert.match(await page.locator('#timed-submission-summary').innerText(), /총점 6\.7점/);
    await page.locator('#timed-submission-answers summary').first().click();
    assert.equal(await page.locator('#timed-submission-answers pre').first().innerText(), answer);
    const archivedDownload = page.waitForEvent('download');
    await page.locator('#timed-submission-download').click();
    const archived = JSON.parse(await fs.readFile(await (await archivedDownload).path(), 'utf8'));
    assert.deepEqual(archived, report);
    await page.locator('#timed-submissions-close').click();
    await page.locator('#timed-end:enabled').click();
    await page.locator('#timed-confirm-end').click();
    await page.locator('#timed-receipt').waitFor();
    await page.waitForFunction(() => !document.fullscreenElement);
    assert.equal(actions.filter(action => action === 'timed-practice-finish').length, 3);
    await page.locator('#cloud-logout').click();
    await page.locator('#account-dialog[open]').waitFor();
    assert.ok(actions.includes('logout'));
    assert.equal(await page.locator('#timed-submissions').isVisible(), false);
    assert.equal(await page.evaluate(() => localStorage.getItem('dju-algolab-session')), null);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), normalKey), 'normal-draft-sentinel');
    assert.ok(!actions.some(action => ['submit', 'draft', 'ai-hint'].includes(action)));

    await page.goto(base + '/algorithm-lab/?chapter=6&problem=6-1');
    await page.waitForFunction(() => document.querySelectorAll('#problems .problem-id').length === 4);
    assert.deepEqual(await page.locator('#problems .problem-id').allTextContents(), ['6-1', '6-2', '6-3', '6-4']);
    assert.equal(await page.locator('#title').textContent(), '1부터 n까지의 합');
    assert.equal(await page.locator('#timed-panel').isVisible(), false);
    assert.equal((await colors(page.locator('html')))[0], 'rgb(13, 18, 28)');

    await page.goto(base + '/algorithm-lab/?chapter=7&problem=7-1');
    await page.waitForFunction(() => document.querySelectorAll('#problems .problem-id').length === 7);
    assert.equal(await page.locator('#problems .problem-id').first().textContent(), '7-1');
    assert.equal(await page.locator('#title').textContent(), '카드를 순서 있게 놓는 경우의 수');

    await page.goto(base + '/algorithm-lab/admin.html?view=timed');
    await page.locator('#admin-login-panel').waitFor();
    assert.equal(await page.locator('#admin-workspace').isVisible(), false);
    await page.locator('#admin-password').fill('incorrect');
    await page.locator('#admin-login-submit').click();
    await page.waitForFunction(() => document.getElementById('admin-login-error').textContent.includes('비밀번호'));
    assert.equal(actions.includes('admin-timed-dashboard'), false);
    await page.locator('#admin-password').fill('admin-browser-only');
    await page.locator('#admin-login-submit').click();
    await page.locator('#timed-admin-rows tr').first().waitFor();
    assert.equal(await page.locator('#admin-standard-view').isVisible(), false);
    assert.equal(await page.locator('#timed-admin-total').innerText(), '4명');
    assert.equal(await page.locator('#timed-admin-active').innerText(), '1명');
    assert.equal(await page.locator('#timed-admin-complete').innerText(), '2명');
    assert.equal(await page.locator('#timed-admin-retries').innerText(), '2회');
    assert.equal(await page.locator('#timed-admin-average').innerText(), '0.0점');
    assert.equal(await page.locator('#timed-admin-average-count').innerText(), '1명 집계');
    assert.match(await page.locator('#timed-admin-rows tr').first().innerText(), /0\.0점\s+6\.7점\s+2회/);
    await page.getByRole('button', {name: student.name + ' 회차별 기록'}).click();
    const history = page.locator('#timed-admin-history[open]');
    await history.waitFor();
    assert.match(await history.innerText(), /3회차\s+빈 코드로 시작/);
    assert.match(await history.innerText(), /2회차\s+이전 답안으로 이어서 풀기/);
    assert.match(await history.innerText(), /1회차\s+첫 연습/);
    await page.locator('#timed-admin-history-close').click();
    await page.locator('#timed-admin-section').selectOption('02');
    assert.equal(await page.locator('#timed-admin-total').innerText(), '2명');
    assert.match(await page.locator('#timed-admin-rows').innerText(), /미수집/);
    assert.match(await page.locator('#timed-admin-rows').innerText(), /미시작/);
    assert.equal(await page.locator('#timed-admin-average').innerText(), '—');
    await page.locator('#timed-admin-search').fill('20000002');
    assert.equal(await page.locator('#timed-admin-rows tr').count(), 1);
    await page.locator('#admin-logout').click();
    await page.locator('#admin-login-panel').waitFor();
    assert.equal(await page.locator('#timed-admin-rows tr').count(), 0);
    assert.deepEqual(browserErrors, []);
    console.log('Browser starter hints, fullscreen, saved submissions, admin login, scores and retry history passed.');
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}
run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
