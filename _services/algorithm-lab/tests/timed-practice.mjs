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
const completion = id => Response.json({status: 'completed',
  output: [{type: 'message', content: [{type: 'output_text', text: JSON.stringify({id})}]}]});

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
    assert.equal(payload.store, false);
    assert.equal(payload.text.format.strict, true);
    assert.ok(!options.body.includes('sensitive'));
    assert.match(payload.input, /sum_to_n/);
    assert.equal(payload.max_output_tokens, 48);
    calls++;
    return completion('1');
  }});
  assert.equal(calls, 1);
  assert.equal(hint.source, 'openai');
  assert.equal(hint.hintId, 1);
  assert.ok(hint.hint.length <= 80 && !/[\r\n`]/.test(hint.hint));
});

test('bad model output, 429, and absent configuration all use a labeled basic hint', async () => {
  for (const fetcher of [async () => completion('unexpected solution'), async () => new Response('', {status: 429})]) {
    assert.equal((await chooseTimedHint({input, env, fetcher})).source, 'basic');
  }
  const missing = await chooseTimedHint({input, env: () => undefined, fetcher: async () => assert.fail('provider')});
  assert.equal(missing.source, 'basic');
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
  assert.equal(Date.parse(initial.deadlineAt) - Date.parse(initial.startedAt), 7_200_000);
  assert.equal(initial.nextHintAt, initial.startedAt);
  const joined = await Promise.all(tokens.slice(1).map(token => request(token, 'start')));
  assert.ok(joined.every(result => result.ok));
  const staleRequest = await request(tokens[0], 'hint', input);
  assert.equal(staleRequest.status, 400);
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
