import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {createHandler} from '../supabase/functions/algorithm-lab/core.mjs';
import {chooseTimedHint, timedProblemIds, TIMED_EDITION} from '../supabase/functions/algorithm-lab/timed-practice.mjs';
import {timedStarterDetailId} from '../supabase/functions/algorithm-lab/timed-hints.mjs';

const bank = JSON.parse(readFileSync(new URL('../../../algorithm-lab/final-problems.json', import.meta.url)));
const input = {problem: 'F06-01-v3', language: 'python', code: 'def sum_to_n(n):\n    return 0',
  execution: 'none', line: null, previous: null};
const typed = {...input, question: '마지막 숫자 n까지 반복하려면 어떻게 써요?'};
const loopReply = {reply: '마지막 숫자까지 반복하려면 끝값에 1을 더하세요.', syntax: 'for i in range(1, n + 1):'};
const env = name => ({SUPABASE_URL: 'https://practice-db.example', SUPABASE_SERVICE_ROLE_KEY: 'db-fixture',
  ALGOLAB_TIMED_OPENAI_API_KEY: 'openai-fixture'})[name];
const completion = (id, extra = {}, provider = {}) => Response.json({status: 'completed', ...provider,
  output: [{type: 'message', content: [{type: 'output_text', text: JSON.stringify({id, ...extra})}]}]});

test('exactly chapters 6–10, problems 1–3; no retired grading editions or challenges', () => {
  const official = bank.filter(p => p.finalExam && !p.retired && p.chapter >= 6 && p.chapter <= 10 && p.examOrder <= 3);
  assert.equal(official.length, 15);
  assert.equal(new Set(official.map(p => p.displayId)).size, 15);
  assert.deepEqual(timedProblemIds.toSorted(), official.map(p => p.id).sort());
});

test('a typed question uses Luna Standard with medium reasoning and keeps student identity private', async () => {
  let calls = 0;
  const hint = await chooseTimedHint({input: {...typed, execution: 'starter', starterDetail: true, student: 'sensitive'},
    env, fetcher: async (url, options) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    assert.equal(options.headers.Authorization, 'Bearer openai-fixture');
    const payload = JSON.parse(options.body);
    assert.equal(payload.model, 'gpt-6-luna');
    assert.deepEqual(payload.reasoning, {effort: 'medium'});
    assert.equal(payload.service_tier, 'default');
    assert.equal(payload.store, false);
    assert.equal(payload.text.format.strict, true);
    assert.ok(!options.body.includes('sensitive'));
    assert.match(payload.input, /sum_to_n/);
    assert.equal(payload.max_output_tokens, 4096);
    calls++;
    return completion('1', loopReply, {model: 'gpt-6-luna', service_tier: 'default'});
  }});
  assert.equal(calls, 1);
  assert.equal(hint.source, 'openai');
  assert.equal(hint.model, 'gpt-6-luna');
  assert.equal(hint.serviceTier, 'default');
  assert.equal(hint.hintId, 1);
  assert.equal(hint.answeredQuestion, true);
  assert.equal(hint.hint, loopReply.reply);
  assert.equal(hint.syntax, 'for i in range(1, n + 1):');
});

test('each topic offers starter instructions and cycles through code hints without calling OpenAI', async () => {
  const noProvider = async () => assert.fail('A basic hint must not use OpenAI.');
  for (const problem of timedProblemIds) {
    for (const language of ['python','c','java']) {
      for (const [previous, id] of [[null, 0], ['0', 1], ['1', 2], ['2', 0]]) {
        const hint = await chooseTimedHint({input: {...input, problem, language, previous}, env, fetcher: noProvider});
        assert.equal(hint.source, 'basic');
        assert.equal(hint.hintId, id);
        assert.ok(hint.hint.length > 0 && hint.hint.length <= 160, problem);
        assert.ok(hint.syntax.length > 0 && hint.syntax.length <= 120, problem);
      }
      const first = await chooseTimedHint({input: {...input, problem, language, execution: 'starter', previous: '1'},
        env, fetcher: noProvider});
      assert.equal(first.hintId, 0, problem + ' / ' + language);
      const detail = await chooseTimedHint({
        input: {...input, problem, language, execution: 'starter', previous: '0', starterDetail: true},
        env, fetcher: noProvider,
      });
      assert.equal(detail.hintId, timedStarterDetailId);
      assert.equal(detail.source, 'basic');
      assert.match(detail.hint, /안내 주석 바로 아래/);
      assert.ok(detail.hint.length <= 160 && detail.syntax.length <= 120, problem + ' / ' + language);
      assert.match(detail.syntax, /^ {4}\S/);
      const afterDetail = await chooseTimedHint({
        input: {...input, problem, language, previous: String(timedStarterDetailId)}, env, fetcher: noProvider,
      });
      assert.equal(afterDetail.hintId, 1);
    }
  }
  const error = await chooseTimedHint({input: {...input, execution: 'error'}, env, fetcher: noProvider});
  assert.equal(error.hintId, 3);
  assert.equal(error.syntax, 'if condition:');
});

test('a question keeps its own variable names, bounds, and indentation in the example', async () => {
  const cases = [
    {language: 'python', problem: 'F08-02', question: 'next_row부터 cost의 마지막 줄까지 어떻게 반복해요?',
      reply: 'next_row부터 시작해서 len(cost) 바로 앞까지 반복합니다.',
      syntax: 'for row in range(next_row, len(cost)):'},
    {language: 'python', problem: 'F11-03', question: 'if와 return의 들여쓰기는 각각 몇 칸인가요?',
      reply: '함수 안에서 if는 4칸, 그 안의 return은 8칸 들여씁니다.',
      syntax: '    if candidate <= current:\n        return 1'},
    {language: 'c', problem: 'F11-03', question: '같을 때도 포함하는 candidate와 current의 조건은?',
      reply: 'candidate가 current 이하일 때 실행하려면 <=를 씁니다.',
      syntax: 'if (candidate <= current) {'},
    {language: 'java', problem: 'F07-02', question: 'Java 배열 a의 마지막 인덱스와 빈 배열인 경우는요?',
      reply: 'a가 비어 있지 않으면 마지막 인덱스는 a.length - 1입니다. 빈 배열에는 유효한 인덱스가 없습니다.',
      syntax: 'if (a.length > 0) {\n    int lastIndex = a.length - 1;\n}'},
  ];
  for (const {language, problem, question, reply, syntax} of cases) {
    const hint = await chooseTimedHint({input: {...input, question, language, problem}, env,
      fetcher: async (_url, options) => {
        const request = JSON.parse(options.body);
        const context = JSON.parse(request.input);
        assert.equal(context.question, question);
        assert.equal(context.language, language);
        assert.deepEqual(request.text.format.schema.required, ['id', 'reply', 'syntax']);
        assert.equal(context.syntax_examples, undefined);
        assert.match(request.instructions, /An empty array has no valid index/);
        assert.match(request.instructions, /positive-length check/);
        return completion('0', {reply, syntax: syntax.replaceAll('\n', '\r\n') + '\r\n'});
      }});
    assert.equal(hint.answeredQuestion, true, question);
    assert.equal(hint.hint, reply);
    assert.equal(hint.syntax, syntax);
  }
});

test('code examples are bounded and a conceptual answer can omit its example', async () => {
  const reply = '입력 크기에 따라 반복 횟수가 어떻게 늘어나는지 확인하세요.';
  const answer = await chooseTimedHint({input: typed, env, fetcher: async () => completion('0', {reply, syntax: ''})});
  assert.equal(answer.answeredQuestion, true);
  assert.equal(answer.syntax, '');
  for (const syntax of ['x'.repeat(121), 'x\n x\n x\n x\n x', '```\nfor i in range(n):\n```']) {
    const rejected = await chooseTimedHint({input: typed, env, fetcher: async () => completion('0', {reply, syntax})});
    assert.equal(rejected.source, 'basic');
    assert.equal(rejected.answeredQuestion, undefined);
  }
  const longReply = await chooseTimedHint({input: typed, env,
    fetcher: async () => completion('0', {reply: '가'.repeat(161), syntax: loopReply.syntax})});
  assert.equal(longReply.source, 'basic');
  assert.equal(longReply.syntax, 'total = 0');
});

test('a configured alternate model still uses its original request settings', async () => {
  const miniEnv = name => name === 'ALGOLAB_TIMED_OPENAI_MODEL' ? 'gpt-4.1-mini' : env(name);
  const hint = await chooseTimedHint({input: typed, env: miniEnv, fetcher: async (_url, options) => {
    const request = JSON.parse(options.body);
    assert.equal(request.model, 'gpt-4.1-mini');
    assert.equal(request.reasoning, undefined);
    assert.equal(request.service_tier, undefined);
    assert.equal(request.max_output_tokens, 200);
    return completion('1', loopReply, {model: 'gpt-4.1-mini', service_tier: 'default'});
  }});
  assert.equal(hint.source, 'openai');
  assert.equal(hint.model, 'gpt-4.1-mini');
  assert.equal(hint.serviceTier, 'default');
});

test('bad model output, 429, and absent configuration all use a labeled basic hint', async () => {
  for (const fetcher of [async () => completion('unexpected solution'), async () => new Response('', {status: 429})]) {
    assert.equal((await chooseTimedHint({input: typed, env, fetcher})).source, 'basic');
  }
  const missing = await chooseTimedHint({input: typed, env: () => undefined, fetcher: async () => assert.fail('provider')});
  assert.equal(missing.source, 'basic');
});

test('timed sign-in returns the timer with the account in one response', async () => {
  const student = {id:'example-student', section:'01', student_no:'00000000', name:'테스트'};
  const timedState = {state:'ready', serverNow:'2026-12-07T01:00:00Z'};
  const requests = [];
  const fixture = createHandler({env, fetcher:async (value, options) => {
    const url = new URL(value);
    requests.push(url.pathname);
    if (url.pathname.endsWith('/rpc/dju_algolab_rate_limit')) return Response.json(true);
    if (url.pathname.endsWith('/dju_algolab_students') && options.method === 'GET') {
      assert.equal(url.searchParams.get('select'), 'id,section,student_no,name');
      return Response.json([{...student, password_hash:'internal'}]);
    }
    if (url.pathname.endsWith('/dju_algolab_students') && options.method === 'PATCH') return Response.json([]);
    if (url.pathname.endsWith('/dju_algolab_sessions')) return Response.json([]);
    if (url.pathname.endsWith('/rpc/dju_algolab_timed_practice')) {
      assert.deepEqual(JSON.parse(options.body), {p_student:student.id,p_edition:TIMED_EDITION,p_action:'status'});
      return Response.json(timedState);
    }
    assert.fail('Unexpected sign-in request ' + url.pathname);
  }});
  const response = await fixture(new Request('https://practice.example/', {
    method:'POST', headers:{Origin:'https://sangdon-park.github.io','Content-Type':'text/plain;charset=UTF-8'},
    body:JSON.stringify({action:'enter',mode:'timed',section:student.section,student_no:student.student_no,name:student.name}),
  }));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(body.student, student);
  const {hintBank, ...timer} = body.timedState;
  assert.deepEqual(timer, timedState);
  assert.deepEqual(Object.keys(hintBank.problems).sort(), timedProblemIds.toSorted());
  assert.deepEqual(hintBank.problems[input.problem][0].syntax, {python:'total = 0', c:'int total = 0;', java:'int total = 0;'});
  assert.match(body.token, /^[a-f0-9]{64}$/);
  assert.ok(!requests.some(route => /(dju_algolab_drafts|dju_algolab_passed)$/.test(route)));
});

test('practice scores use the authenticated student and the dashboard requires the admin role', async () => {
  const studentToken = 'a1'.repeat(32), adminToken = 'b1'.repeat(32);
  const hash = async value => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))).toString('hex');
  const studentHash = await hash(studentToken), adminHash = await hash(adminToken);
  const studentId = 'example-student';
  const startedAt = '2026-12-07T01:00:00.123456+00:00', finishedAt = '2026-12-07T01:10:00.987654+00:00';
  const run = {state:'complete', attempt:2, answerAttempt:1, startedAt, finishedAt, scoreSaved:true};
  const dashboard = {students:[{name:'테스트', attempts:[{...run, score:0, solved:0}]}], updated_at:finishedAt};
  const rpcCalls = [];
  const fixture = createHandler({env, fetcher:async (value, options) => {
    const url = new URL(value);
    if (url.pathname.endsWith('/dju_algolab_sessions')) {
      const tokenHash = url.searchParams.get('token_hash');
      if (tokenHash === 'eq.' + studentHash) return Response.json([{role:'student',student_id:studentId,token_hash:studentHash}]);
      if (tokenHash === 'eq.' + adminHash) return Response.json([{role:'admin',token_hash:adminHash}]);
      return Response.json([]);
    }
    const rpc = url.pathname.split('/').at(-1);
    if (rpc === 'dju_algolab_rate_limit') return Response.json(true);
    rpcCalls.push([rpc, JSON.parse(options.body)]);
    if (rpc === 'dju_algolab_timed_submit') return Response.json(run);
    if (rpc === 'dju_algolab_timed_restore_scores') return Response.json(1);
    if (rpc === 'dju_algolab_timed_dashboard') return Response.json(dashboard);
    assert.fail('Unexpected request ' + url.pathname);
  }});
  const request = (action, token, body = {}) => fixture(new Request('https://practice.example/', {
    method:'POST', headers:{Authorization:'Bearer ' + token}, body:JSON.stringify({action, ...body}),
  }));
  const identity = {p_student:studentId, p_edition:TIMED_EDITION};
  assert.equal((await request('admin-timed-dashboard', studentToken)).status, 403);
  assert.equal((await request('admin-timed-dashboard', '')).status, 401);
  assert.equal((await request('timed-practice-finish', studentToken, {attempt:2, answerAttempt:1,
    result:{score:100.1, solved:15}})).status, 400);
  assert.equal((await request('timed-practice-finish', studentToken, {attempt:2,
    result:{score:0, solved:0}})).status, 400);
  const history = {attempt:1, answerAttempt:1, startedAt, finishedAt, score:6.7, solved:1};
  assert.equal((await request('timed-practice-restore-scores', studentToken, {scores:[history, history]})).status, 400);
  assert.deepEqual(rpcCalls, []);
  const finished = await request('timed-practice-finish', studentToken, {
    attempt:2, answerAttempt:1, student_id:'someone-else', result:{score:0, solved:0, code:'not needed'},
  });
  assert.deepEqual(await finished.json(), run);
  const restored = await request('timed-practice-restore-scores', studentToken, {scores:[history]});
  assert.deepEqual(await restored.json(), {saved:1});
  assert.deepEqual(await (await request('admin-timed-dashboard', adminToken)).json(), dashboard);
  assert.deepEqual(rpcCalls, [
    ['dju_algolab_timed_submit',{...identity,p_attempt:2,p_answer_attempt:1,p_score:0,p_solved:0}],
    ['dju_algolab_timed_restore_scores',{...identity,p_scores:[{attempt:1,answer_attempt:1,
      started_at:startedAt,finished_at:finishedAt,score:6.7,solved:1}]}],
    ['dju_algolab_timed_dashboard',{p_edition:TIMED_EDITION}],
  ]);
});

test('40 active students have independent hints, two tabs share the same server slot', async () => {
  const examStart = Date.parse('2026-12-07T10:00:00+09:00');
  let now = examStart;
  const sessions = new Map();
  let usage = 0;
  let providerBudget = 0;
  let hintClaims = 0;
  const fixture = createHandler({env, fetcher: async (url, options) => {
    if (url.startsWith('https://api.openai.com/')) {
      usage++;
      return completion('0', loopReply);
    }
    if (url.includes('/rest/v1/dju_algolab_sessions?')) {
      const entries = [...sessions.keys()].map(student => ({role: 'student', student_id: student, token_hash: student}));
      const hash = new URL(url).searchParams.get('token_hash').slice(3);
      return Response.json(entries.filter(student => student.student_id === hash));
    }
    if (url.endsWith('/rpc/dju_algolab_rate_limit')) {
      if (options.body.includes('timed-practice:provider:daily')) providerBudget++;
      return Response.json(true);
    }
    assert.ok(url.endsWith('/rpc/dju_algolab_timed_practice'), url);
    const {p_student, p_edition, p_action, p_attempt = 1, p_answer_attempt = 1} = JSON.parse(options.body);
    assert.equal(p_edition, TIMED_EDITION);
    let run = sessions.get(p_student);
    if (p_action === 'start' && !run) {
      run = {attempt: 1, answerAttempt: 1, started: now, next: now, finished: null};
      sessions.set(p_student, run);
    }
    assert.ok(run);
    const matches = p_attempt === run.attempt && p_answer_attempt === run.answerAttempt;
    if (['restart', 'restart-fresh'].includes(p_action) && matches && run.finished) {
      const nextAttempt = run.attempt + 1;
      run = {attempt: nextAttempt, answerAttempt: p_action === 'restart-fresh' ? nextAttempt : run.answerAttempt,
        started: now, next: run.next, finished: null};
      sessions.set(p_student, run);
    }
    if (p_action === 'finish' && matches) run.finished ??= now;
    let state = run.finished ? 'complete' : 'active';
    if (p_action === 'hint') hintClaims++;
    if (state === 'active' && p_action === 'hint' && matches) {
      state = now < run.next ? 'wait' : 'claimed';
      if (state === 'claimed') run.next = now + 10_000;
    }
    const iso = value => new Date(value).toISOString();
    return Response.json({state, serverNow: iso(now), attempt: run.attempt, answerAttempt: run.answerAttempt, startedAt: iso(run.started),
      nextHintAt: iso(run.next), finishedAt: run.finished ? iso(run.finished) : null});
  }});
  const tokens = Array.from({length: 40}, (_, index) => (index + 1).toString(16).padStart(64, '0'));
  const makeHash = async token => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))).toString('hex');
  for (const token of tokens) sessions.set(await makeHash(token), null);
  const request = (token, action, body = {}) => fixture(new Request('https://practice.example/', {
    method: 'POST', headers: {Authorization: 'Bearer ' + token},
    body: JSON.stringify({action: 'timed-practice-' + action, ...body}),
  }));
  const initial = await (await request(tokens[0], 'start')).json();
  const preflight = origin => fixture(new Request('https://practice.example/', {method:'OPTIONS', headers:{Origin:origin}}));
  const browserPreflight = await preflight('https://sangdon-park.github.io');
  assert.equal(browserPreflight.status,204);
  assert.equal(browserPreflight.headers.get('Access-Control-Max-Age'),'600');
  const backupPreflight = await preflight('https://sangdon-park.vercel.app');
  assert.equal(backupPreflight.status,204);
  assert.equal(backupPreflight.headers.get('Access-Control-Allow-Origin'),'https://sangdon-park.vercel.app');
  assert.equal((await preflight('https://different.example')).status,403);
  assert.equal(initial.attempt, 1);
  assert.equal(initial.finishedAt, null);
  assert.equal(initial.nextHintAt, initial.startedAt);
  const reload = await (await request(tokens[0], 'status', {includeHintBank: true})).json();
  assert.equal(Object.keys(reload.hintBank.problems).length, 15);
  const joined = await Promise.all(tokens.slice(1).map(token => request(token, 'start')));
  assert.ok(joined.every(result => result.ok));
  const staleRequest = await request(tokens[0], 'hint', input);
  assert.equal(staleRequest.status, 400);
  assert.equal((await request(tokens[0], 'hint', {...input, trigger:'click', question:'가'.repeat(201)})).status,400);
  assert.equal(hintClaims, 0);
  assert.equal(usage, 0);

  const clicked = {...input, trigger: 'click'};
  const basic = {problem: 'F11-03', language: 'python', trigger: 'click', execution: 'starter', previous: 1, question: '  \t  '};
  const responses = await Promise.all([...tokens, tokens[0]].map(async (token, i) =>
    (await request(token, 'hint', i % 2 === 0 ? basic : {...typed, trigger: 'click'})).json()));
  assert.equal(responses.filter(result => result.source === 'basic').length, 20);
  for (const hint of responses.filter(result => result.source === 'basic')) {
    assert.equal(hint.hintId, 0);
    assert.match(hint.hint, /current는 현재 비용.*새 비용이 8/);
    assert.equal(hint.syntax, 'if candidate <= current:\n    return 1');
  }
  assert.equal(responses.filter(result => result.source === 'openai' && result.answeredQuestion).length, 20);
  assert.equal(responses.filter(result => result.state === 'wait').length, 1);
  assert.equal((await (await request(tokens[0], 'hint', {...typed, trigger: 'click'})).json()).state, 'wait');
  const nextStarterHint = {...basic, previous: 0, starterDetail: true};
  assert.equal((await (await request(tokens[0], 'hint', nextStarterHint)).json()).state, 'wait');
  now += 9_999;
  assert.equal((await (await request(tokens[0], 'hint', nextStarterHint)).json()).state, 'wait');
  now++;
  const guide = await (await request(tokens[0], 'hint', nextStarterHint)).json();
  assert.equal(guide.state, 'claimed');
  assert.equal(guide.source, 'basic');
  assert.equal(guide.hintId, timedStarterDetailId);
  assert.equal(guide.syntax, '    if candidate <= current:\n        return 1');
  assert.equal(Date.parse(guide.nextHintAt), now + 10_000);
  assert.equal(usage, 20);
  assert.equal(providerBudget, 20);
  const bad = await request(tokens[0], 'hint', {...clicked, problem: 'F07-04'});
  assert.equal(bad.status, 400);
  now += 500;
  const resumed = await (await request(tokens[0], 'start')).json();
  assert.equal(resumed.startedAt, initial.startedAt);
  now = examStart + 3 * 60 * 60 * 1000;
  const afterThreeHours = await (await request(tokens[1], 'hint', {...clicked, attempt:1})).json();
  assert.equal(afterThreeHours.state, 'claimed');
  const firstFinish = await (await request(tokens[0], 'finish', {attempt:1})).json();
  assert.equal(firstFinish.finishedAt, new Date(now).toISOString());
  now += 10_000;
  assert.equal((await (await request(tokens[0], 'hint', clicked)).json()).state, 'complete');
  assert.equal((await request(tokens[0], 'restart')).status, 400);
  const restarted = await Promise.all([1, 1].map(async attempt =>
    (await request(tokens[0], 'restart', {attempt, includeHintBank:true})).json()));
  for (const run of restarted) {
    assert.equal(run.state, 'active');
    assert.equal(run.attempt, 2);
    assert.equal(run.finishedAt, null);
    assert.equal(Object.keys(run.hintBank.problems).length, 15);
  }
  assert.equal((await (await request(tokens[0], 'finish', {attempt:1})).json()).state, 'active');
  assert.equal((await (await request(tokens[0], 'finish', {attempt:2})).json()).state, 'complete');
  assert.equal((await (await request(tokens[0], 'restart', {attempt:1})).json()).attempt, 2);
  assert.equal((await request(tokens[0], 'restart-fresh', {attempt:2, answerAttempt:3})).status, 400);
  const fresh = await (await request(tokens[0], 'restart-fresh', {attempt:2, answerAttempt:1})).json();
  assert.equal(fresh.state, 'active');
  assert.equal(fresh.attempt, 3);
  assert.equal(fresh.answerAttempt, 3);
  assert.equal((await (await request(tokens[0], 'finish', {attempt:3})).json()).state, 'active');
  assert.equal((await (await request(tokens[0], 'finish', {attempt:3, answerAttempt:3})).json()).state, 'complete');
  const carry = await (await request(tokens[0], 'restart', {attempt:3, answerAttempt:3})).json();
  assert.equal(carry.attempt, 4);
  assert.equal(carry.answerAttempt, 3);
  assert.equal(usage, 20);
});
