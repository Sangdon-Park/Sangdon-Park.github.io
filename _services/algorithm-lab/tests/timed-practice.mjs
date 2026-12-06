import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {createHandler} from '../supabase/functions/algorithm-lab/core.mjs';
import {chooseTimedHint, timedProblemIds, TIMED_EDITION} from '../supabase/functions/algorithm-lab/timed-practice.mjs';

const bank = JSON.parse(readFileSync(new URL('../../../algorithm-lab/final-problems.json', import.meta.url)));
const input = {problem: 'F06-01-v3', language: 'python', code: 'def sum_to_n(n):\n    return 0',
  execution: 'none', line: null, previous: null};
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

test('OpenAI selects a small authored hint without reference answers or identifying fields', async () => {
  let calls = 0;
  const hint = await chooseTimedHint({input: {...input, student: 'sensitive'}, env, fetcher: async (url, options) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    assert.equal(options.headers.Authorization, 'Bearer openai-fixture');
    const payload = JSON.parse(options.body);
    assert.equal(payload.model, 'gpt-6-luna');
    assert.deepEqual(payload.reasoning, {effort: 'none'});
    assert.equal(payload.service_tier, 'fast');
    assert.equal(payload.store, false);
    assert.equal(payload.text.format.strict, true);
    assert.ok(!options.body.includes('sensitive'));
    assert.match(payload.input, /sum_to_n/);
    assert.equal(payload.max_output_tokens, 48);
    calls++;
    return completion('1', {}, {model: 'gpt-6-luna', service_tier: 'fast'});
  }});
  assert.equal(calls, 1);
  assert.equal(hint.source, 'openai');
  assert.equal(hint.model, 'gpt-6-luna');
  assert.equal(hint.serviceTier, 'fast');
  assert.equal(hint.hintId, 1);
  assert.ok(hint.hint.length <= 80 && !/[\r\n`]/.test(hint.hint));
  assert.equal(hint.syntax, 'for i in range(1, n + 1):');
});

test('each of the 15 topics has three bounded syntax examples per language', async () => {
  for (const problem of timedProblemIds) {
    for (const language of ['python','c','java']) {
      for (const id of ['0','1','2']) {
        const hint = await chooseTimedHint({input: {...input, problem, language}, env,
          fetcher: async () => completion(id)});
        assert.equal(hint.source, 'openai');
        assert.ok(hint.hint.length > 0 && hint.hint.length <= 160, problem);
        assert.ok(hint.syntax.length > 0 && hint.syntax.length <= 120, problem);
      }
    }
  }
});

test('answers the optional question and supplies a server-authored syntax example', async () => {
  const question = '배열을 0으로 채우는 구문이 뭐예요?';
  const reply = '배열을 선언할 때 초기값을 지정하면 됩니다. 반복하기 전에 필요한 크기부터 확인하세요.';
  const hint = await chooseTimedHint({input: {...input, question, language:'java'}, env,
    fetcher: async (_url, options) => {
      const request = JSON.parse(options.body);
      const context = JSON.parse(request.input);
      assert.equal(context.question, question);
      assert.equal(context.language,'java');
      assert.deepEqual(request.text.format.schema.required, ['id','reply','syntaxKey']);
      assert.ok(request.text.format.schema.properties.syntaxKey.enum.includes('array'));
      assert.equal(context.syntax_examples.inclusive_loop, 'for (int i = 1; i <= n; ++i) { ... }');
      assert.equal(context.syntax_examples.array, 'int[] values = new int[n];');
      return completion('0', {reply, syntaxKey:'array'}, {model:'gpt-6-luna', service_tier:'default'});
    }});
  assert.equal(hint.source, 'openai');
  assert.equal(hint.answeredQuestion, true);
  assert.equal(hint.serviceTier, 'default');
  assert.equal(hint.hint, reply);
  assert.equal(hint.syntax, 'int[] values = new int[n];');
  const rejected = await chooseTimedHint({input: {...input, question}, env,
    fetcher: async () => completion('0', {reply: '가'.repeat(161), syntaxKey:'array'})});
  assert.equal(rejected.source, 'basic');
  assert.equal(rejected.answeredQuestion, undefined);
  assert.equal(rejected.syntax, 'total = 0');
});

test('a configured alternate model still uses its original request settings', async () => {
  const miniEnv = name => name === 'ALGOLAB_TIMED_OPENAI_MODEL' ? 'gpt-4.1-mini' : env(name);
  const hint = await chooseTimedHint({input, env: miniEnv, fetcher: async (_url, options) => {
    const request = JSON.parse(options.body);
    assert.equal(request.model, 'gpt-4.1-mini');
    assert.equal(request.reasoning, undefined);
    assert.equal(request.service_tier, undefined);
    return completion('1', {}, {model: 'gpt-4.1-mini', service_tier: 'default'});
  }});
  assert.equal(hint.source, 'openai');
  assert.equal(hint.model, 'gpt-4.1-mini');
  assert.equal(hint.serviceTier, 'default');
});

test('bad model output, 429, and absent configuration all use a labeled basic hint', async () => {
  for (const fetcher of [async () => completion('unexpected solution'), async () => new Response('', {status: 429})]) {
    assert.equal((await chooseTimedHint({input, env, fetcher})).source, 'basic');
  }
  const missing = await chooseTimedHint({input, env: () => undefined, fetcher: async () => assert.fail('provider')});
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
  assert.deepEqual(body.timedState, timedState);
  assert.match(body.token, /^[a-f0-9]{64}$/);
  assert.ok(!requests.some(route => /(dju_algolab_drafts|dju_algolab_passed)$/.test(route)));
});

test('40 active students have independent hints, two tabs share the same server slot', async () => {
  const examStart = Date.parse('2026-12-07T10:00:00+09:00');
  let now = examStart;
  const sessions = new Map();
  let usage = 0;
  let hintClaims = 0;
  const fixture = createHandler({env, fetcher: async (url, options) => {
    if (url.startsWith('https://api.openai.com/')) {
      usage++;
      return completion('0');
    }
    if (url.includes('/rest/v1/dju_algolab_sessions?')) {
      const entries = [...sessions.keys()].map(student => ({role: 'student', student_id: student, token_hash: student}));
      const hash = new URL(url).searchParams.get('token_hash').slice(3);
      return Response.json(entries.filter(student => student.student_id === hash));
    }
    if (url.endsWith('/rpc/dju_algolab_rate_limit')) return Response.json(true);
    assert.ok(url.endsWith('/rpc/dju_algolab_timed_practice'), url);
    const {p_student, p_edition, p_action} = JSON.parse(options.body);
    assert.equal(p_edition, TIMED_EDITION);
    let run = sessions.get(p_student);
    if (p_action === 'start' && !run) {
      run = {started: now, deadline: now + 7_200_000, next: now, finished: null};
      sessions.set(p_student, run);
    }
    assert.ok(run);
    if (p_action === 'finish') run.finished ??= now;
    let state = run.finished || now >= run.deadline ? 'complete' : 'active';
    if (p_action === 'hint') hintClaims++;
    if (state === 'active' && p_action === 'hint') {
      state = now < run.next ? 'wait' : 'claimed';
      if (state === 'claimed') run.next = now + 20_000;
    }
    const iso = value => new Date(value).toISOString();
    return Response.json({state, serverNow: iso(now), startedAt: iso(run.started),
      deadlineAt: iso(run.deadline), nextHintAt: iso(run.next), finishedAt: run.finished ? iso(run.finished) : null});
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
  assert.equal((await preflight('https://different.example')).status,403);
  assert.equal(Date.parse(initial.deadlineAt) - Date.parse(initial.startedAt), 7_200_000);
  assert.equal(initial.nextHintAt, initial.startedAt);
  const joined = await Promise.all(tokens.slice(1).map(token => request(token, 'start')));
  assert.ok(joined.every(result => result.ok));
  const staleRequest = await request(tokens[0], 'hint', input);
  assert.equal(staleRequest.status, 400);
  assert.equal((await request(tokens[0], 'hint', {...input, trigger:'click', question:'가'.repeat(201)})).status,400);
  assert.equal(hintClaims, 0);
  assert.equal(usage, 0);

  const clicked = {...input, trigger: 'click'};
  const responses = await Promise.all([...tokens, tokens[0]].map(async token => (await request(token, 'hint', clicked)).json()));
  assert.equal(responses.filter(result => result.source === 'openai').length, 40);
  assert.equal(responses.filter(result => result.state === 'wait').length, 1);
  assert.equal(usage, 40);
  const bad = await request(tokens[0], 'hint', {...clicked, problem: 'F07-04'});
  assert.equal(bad.status, 400);
  now += 500;
  const resumed = await (await request(tokens[0], 'start')).json();
  assert.equal(resumed.deadlineAt, initial.deadlineAt);
  await request(tokens[0], 'finish');
  now += 20_000;
  assert.equal((await (await request(tokens[0], 'hint', clicked)).json()).state, 'complete');
  now = examStart + 7_200_000;
  assert.equal((await (await request(tokens[1], 'hint', clicked)).json()).state, 'complete');
  assert.equal(usage, 40);
});
