# Algorithm Lab classroom service

## Fullscreen coding practice

The student entry is `/algorithm-lab/?mode=timed`. A session stays open until final
submission. Students can restart with the existing answers or open a fresh workspace.
Previous submissions can be reviewed and downloaded in the same browser. Practice
includes problems 1–3 in Chapters 6–10, including the archived 6-1 and 7-1 definitions.
Code and test results are saved locally per account. Each practice problem
publishes the same cases used for sample runs and grading. Each case counts
equally within its problem, and each problem counts equally toward the
100-point total. The browser runs Python, C, or Java locally. The server stores
each attempt's start, final submission, hint usage, and submitted score summary.
Open `/algorithm-lab/admin.html?view=timed` with the existing admin password to
see the current practice status, latest and highest scores, and retry history.
Browser-held submission scores can sync on a later visit from that browser.

Set `ALGOLAB_TIMED_OPENAI_API_KEY` in the project's Edge Function secrets.
`ALGOLAB_TIMED_OPENAI_MODEL` defaults to `gpt-6-luna` with medium reasoning and
Standard processing. Luna has a 4,096-token generation limit including reasoning.
Students can enter a question of up to 200 characters and click **AI에 질문하기**.
OpenAI receives the question, an excerpt of the current code, the problem topic,
and a short execution signal. A blank question shows a prepared hint immediately.
Both paths share a 10-second interval between accepted requests across tabs.

Apply `supabase/migrations/20261206090000_timed_practice.sql`,
`supabase/migrations/20261206133800_timed_manual_hints.sql`,
`supabase/migrations/20261206160000_practice_remove_time_limit.sql`,
`supabase/migrations/20261206170000_practice_fresh_restart.sql`,
`supabase/migrations/20261207090000_practice_admin_scores.sql`, and
`supabase/migrations/20261207100000_practice_hint_cooldown.sql`, deploy the
`algorithm-lab` Edge Function, and publish the static files. Verify with
`node --test _services/algorithm-lab/tests/timed-practice.mjs` and
`node _services/algorithm-lab/tests/timed-practice-browser.cjs`. The browser test
intercepts the API and uses a fixture for its worker. Provide Playwright through
`NODE_PATH` and optionally set `ALGOLAB_CHROME` to the Chrome executable.

## Additional Chapter 7 challenges (2026-11-03)

`algorithm-lab/challenge-problems.json` adds 7-5 bracket completion, 7-6 simple
maze paths, and 7-7 4×4 Sudoku solution counts. These are extra practice tasks,
separate from the existing 22 active final-exam tasks. Chapter 7 navigation now
contains two core tasks and four challenges. The lecture PPTX is unchanged.

Each task has a complete callable contract, four explained examples, staged
hints, Python/C/Java references, direct-input validation, and classroom progress
recording. Apply `chapter7-challenges-migration.sql` and deploy `algorithm-lab`
before publishing the static files. The migration only expands two existing
problem-ID constraints; it does not update or delete student records.

Validation: `tests/chapter7-challenges.py`, `tests/chapter7-challenges.mjs`, and
`tests/chapter7-challenges-browser.cjs`. They check 43 cases per language, 420
independent comparisons, unfinished answers, direct inputs, hints, mobile layout,
and the local save queue. The browser suite intercepts every classroom API call.

## Chapter 7 visual lecture (2026-11-03)

The 108-slide lecture teaches the phone-keypad introduction, 7-2 subset sum
count, and 7-3 graph coloring. Each problem keeps its Python walkthrough
immediately before its C walkthrough. The 7-1 and 7-4 exercises remain excluded
from the lecture; 7-4 is still a site-only challenge. Concrete problem statements start on
slides 3, 12, and 67. Every slide includes a Korean read-aloud script.

The function examples distinguish the chosen values, current sum, next array
position, and returned count using arrow-linked drawings. Empty, chosen-2,
chosen-1-and-2, and no-remaining-number states are compared explicitly.
New diagrams show waiting recursive calls and the return counts flowing back.

All solution lines are explained with code fragments, concrete runtime values,
and matching images: Python subset count on slides 46–55, Python coloring on
90–97, C subset count on 63–65, and C coloring on 102–105. The full editable
Python solutions start on slides 56 and 98; C solutions start on 66 and 106.
The coverage is 9/9 Python subset lines, 19/19 Python coloring lines, 10/10 C
subset lines, and 15/15 C coloring lines, including block boundaries.
The reference functions and practice tests are unchanged. Duplicate embedded
images are shared without changing pixels, reducing the PPTX download size.

## Final coding practice: Chapters 6–11 (2026-11-02)

The student catalog has 22 active tasks. Chapters 6 and 7 each have two core tasks
and one challenge; Chapters 8–11 retain four tasks each. The announced final exam
selects 10 tasks and evaluates code execution results.

`algorithm-lab/final-problems.json` retains the old 6-1 and 7-1 records for saved
work and grading compatibility. `LAB_RETIRED` hides their stable IDs
`F06-01-v3` and `F07-01` from navigation and redirects saved links to the first
active task in the chapter. Existing answers and results remain exportable.
No database migration or student-record change is needed for this catalog update.

The 39-slide Chapter 6 PPTX/PDF covers 6-2 and 6-3 through illustrated paths,
recursion, and contiguous intervals without tables. Their Python reference code
starts on slides 17 and 35. The challenge has no PPTX slide reference. It remains
available on the practice site with the original function and tests. Top-down,
bottom-up, memoization, Python dictionaries, and C integer types remain covered.
The stair task accepts heights 1–90 and explicitly requests bottom-up loops.
Start with one way for height 1 and two ways for height 2, then iterate from 3.
Height 0 is rejected by the input validator and is absent from the seven tests.
Top-down code is presented as a comparison. Every slide includes Korean speaker notes, and the calculation
frames show the changing stored answers before introducing code.

Apply `final-24-migration.sql`, `chapter6-v2-migration.sql`, and then
`chapter6-four-levels-migration.sql`, and deploy
the existing `algorithm-lab` function before publishing the static catalog.
The migration only extends two problem-ID checks. P77–P86 and all their old drafts,
submissions and scores remain stored and exportable; `F06-01` and `F06-02`
also remain stored and accepted for older records. Those old Chapter 6 tasks no
longer appear in the active navigation or completion statistics. Chapters 1–5
retain their existing materials and catalog. The old Chapter 6 100-question deck
has been removed from the published learning flow.

Checks (no production student writes):

```powershell
node _services/algorithm-lab/tests/final-24.mjs
node _services/algorithm-lab/tests/final-24-c.mjs
python _services/algorithm-lab/tests/final-24.py
python _services/algorithm-lab/tests/chapter6-v2.py
python _services/algorithm-lab/tests/pptx-coding-coverage.py
node _services/algorithm-lab/tests/chapter-02-dashboard.mjs
node _services/algorithm-lab/tests/peer-review.mjs
```

These verify 153 reference cases per language, rejected unfinished solutions,
direct C inputs, all 216 language-specific public examples, input constraints,
160 independent enumeration comparisons, slide/code agreement and chapter totals.
The Chapter 6 checks separately enumerate positive-height stairs, compare 300 random arrays
against exhaustive contiguous intervals, check 259 sum inputs and 200 independent
shortest paths, and cover negative-only arrays and large integer results.
Only the new sum task receives a new ID. No student data migration or deletion
is required.
The practice service retains the classroom grading scope documented below; this
change prepares public study material and does not create the final exam session.

## Anonymous pair code review (2026-10-21)

`/algorithm-lab/peer-review.html` snapshots a voluntarily shared practice solution.
The server places students in progress quartiles within their section, based on
distinct solved problems recorded by the service. Ties stay together. Within the
same section, problem, answer language and quartile, it pairs the nearest solution
counts. Unmatched students wait; matching never silently switches sections or languages.
The SQL enqueue RPC serializes matching and preserves idempotency.

Partners exchange anonymous reviews. Names, student numbers, partner record IDs
and progress bands are omitted from student responses. A student's own name and
number are rejected in the initial shared code/explanation. Students are also
asked to omit identifying details from feedback, and the service rejects their
own name and student number in feedback. Both students submit their
reviews before received feedback is released. Original code, structured feedback,
revision decisions, final code and reflection are preserved on the server.

From the fullscreen practice receipt, students can choose a previously submitted
solution in the same browser and join round 1 or 2. Matching stays within that
round. The selected code and the student's explanation are shared on request.
The server records the practice submission time and any available browser checks.

Instructor view `?view=teacher` requires an existing admin session. Instructors
can see identities, record a 0–5 rubric assessment, filter the two activity rounds,
and export a summary CSV or detailed ACT evidence with participant identifiers removed.
These records support assessment of regular coding practice; the
feature does not change existing course grade weights or examination records.
Practice browser-check results remain the progress proxy described below.

Apply `peer-review-migration.sql` and `supabase/migrations/20261206180000_practice_peer_review_rounds.sql`,
then deploy the Edge Function and static files.
Run `node _services/algorithm-lab/tests/peer-review.mjs` for authorization,
anonymity, matching bands, feedback release, reflection and grading checks.

The GitHub Pages UI remains in `/algorithm-lab/`. This directory starts with `_`
and is not published as a Jekyll site directory. It contains the reproducible
Supabase schema and Edge Function source, without credentials.

## Deployed service

- Supabase project: `tltrbkttwzvwghaplurl` (school project)
- Edge Function: `algorithm-lab`
- Dedicated tables: `public.dju_algolab_*`
- No existing school tables, auth users, or policies are modified.
- Students enter with section, student number and name; no student password or join code.
- Matching identities reconnect to existing records (classroom self-identification).
- Legacy password columns remain for compatibility with already open old pages.
- Admin passwords use PBKDF2-SHA256, 120,000 iterations and independent salts.
- Session tokens are random 256-bit values; only hashes are stored in the DB.
- Student sessions expire after 30 days; admin sessions after 8 hours.
- All direct anonymous/authenticated table and RPC access is revoked. The Edge
  Function validates its own session and role before service-role access.
- Admin password changes revoke admin sessions. Passwords can be changed in
  the dashboard; the initial secret is then superseded by the DB hash.

## Scope of grading

This is a classroom progress tracker. Code execution and correctness checks still
run in the browser. The service validates result shapes and records receipt time,
identity, source, and code, but does not independently execute submitted code.
It is not an authoritative or tamper-resistant examination judge. Imported
historic records are tagged `legacy` and excluded from new submission counts.
Dashboard completion counts a problem solved in either language once.

## Chapter 2

- Chapter 1 keeps P01–P12; chapter 2 adds P13–P36 (24 Python/C exercises).
- Chapter selection scopes navigation, completion, answer downloads and instructor statistics.
- `build_chapter2.py` produces `algorithm-lab/chapter-02.json`; `build_chapter2_examples.mjs` produces the standalone C examples. The browser worker and C examples share `chapter-02-harness.js`.
- Update existing databases with `chapter-02-migration.sql`, then deploy the Edge Function. This extends the two problem-ID checks without modifying student records or access policies.
- The original 59-slide PPTX is preserved. The separate Python/C edition has 95 editable slides and is linked from both course pages.

From the repository root:

```powershell
python _services/algorithm-lab/tests/chapter-02.py
node _services/algorithm-lab/tests/chapter-02.mjs
node _services/algorithm-lab/tests/chapter-02-dashboard.mjs
```

These run 146 cases per language through the actual graders, test the original C harness and invalid answers, and check instructor totals without accessing student data.

### Chapter 2 written exercises

The algorithm-writing edition keeps the 60 multiple-choice questions and organizes questions 61–100 into 30 short-answer questions and 10 implementation tasks (61, 65, 69, 71, 74, 78, 79, 80, 88, 99). The DOCX includes design steps, complexity, boundary examples and marking criteria. The classroom PPTX presents each implementation task followed by separate Python and C solutions, and each short-answer question followed by an explanation (210 slides total). Both course pages link to the revised editions; original files remain available.

The question bank and executable reference checks can be reproduced from the repository root:

```powershell
python _services/algorithm-lab/build_chapter2_exercises.py
node _services/algorithm-lab/tests/chapter-02-written.mjs
```

The generator writes `.codex-pptx-work/chapter2-exercises/questions.json` and checks the 10 Python implementations against 65 cases. The Node test compiles and executes the 10 C implementations with the browser's WebAssembly compiler against the same cases. These commands validate the content; they do not rebuild the delivered DOCX/PPTX layouts.

## Deployment

### Chapters 2–6 PPTX coding practice

`/algorithm-lab/?chapter=2` opens the 47 active writing exercises in
the existing dark workspace; the old `exercises.html` URL redirects here.
Each chapter lists PPTX exercises first, followed immediately by existing
lecture practice in one list; stored problem IDs remain unchanged. Coverage: chapter 2
questions 61/65/69/71/74/78/79/80/88/99, chapter 3 questions
91/92/95/97/98/99/100, chapter 4 questions 91–100, and chapters 5–6 questions 91–100.
Chapter 4 questions 97/98 cover two-pointer partition and quicksort, with
Python/C examples, matching lecture conventions and stored-array checks.
They retain their original IDs within P37–P86 and existing progress; P87/P88
retain the quicksort tasks when their displayed numbers change from 101/102 to 97/98.
P63/P64 are retired; their historical records remain stored. P49, P50,
and P52 are retired because their algorithms are not covered in the lecture body.
Each has the PPTX
prompt, Python/C reference, public examples, additional tests and a written
preparation panel. Written self-checks are separate from execution scores;
students can append their notes as code comments for cloud storage/export.
Chapters 1–3 require only the code and its time-complexity explanation; the
preparation panel asks only for time complexity and retains older notes in storage.

`exercise-source.json` was checked against the current PPTX question and code
slides. Stable source IDs and saved random test cases prevent removals from
renumbering later exercises or changing their verified cases. The generator
records file hashes in the public problem bank. Large
integer outputs are transported as decimal strings to avoid JavaScript rounding,
while students must still return integers. Mutation checks cover sorting,
path compression, relaxation and memoization. Supplied helpers/tables are
available to both runtimes as specified in the source exercises.

```powershell
python _services/algorithm-lab/build_exercise_lab.py
python _services/algorithm-lab/tests/exercise-lab.py
node _services/algorithm-lab/tests/exercise-lab.mjs
node _services/algorithm-lab/tests/chapter-02-dashboard.mjs
```

Apply `exercise-lab-migration.sql`, followed by `chapter-04-sorts-migration.sql`,
before deploying the updated Edge Function and the new public catalog.
This only extends accepted problem IDs; it does not remove student records.
The database must allow P87/P88 in both draft and submission constraints;
updating the Edge Function's TOTALS alone is insufficient. `exercise-sync.mjs`
checks the schema and supplement migration against the complete backend catalog.
Storage allows IDs through P88. The visible catalog has 72 problems: 11 / 24 / 7 /
10 / 10 / 10 by chapter. Ten duplicated chapter-two lecture problems redirect
to their PPTX versions via `problem-catalog.js`. Legacy drafts remain stored and
are copied only into an empty canonical draft; they must be checked against the
current tests again. P04 (first-occurrence binary search) is also retired because
the lecture teaches only ordinary binary search. Existing records are retained;
new submissions are accepted only for active catalog IDs. Answer downloads
include archived duplicate and retired drafts.

From the repository root, using an already authenticated Supabase CLI:

```powershell
npx supabase db query --linked --project-ref tltrbkttwzvwghaplurl --agent no -f _services/algorithm-lab/schema.sql
npx supabase secrets set --project-ref tltrbkttwzvwghaplurl --env-file PATH_TO_PRIVATE_ENV
npx supabase functions deploy algorithm-lab --project-ref tltrbkttwzvwghaplurl --use-api --no-verify-jwt --workdir _services/algorithm-lab
```

Disabling the platform JWT check is intentional: all protected actions require
the application's opaque session token instead. Do not remove role checks.

Required secrets: `ALGOLAB_ADMIN_HASH`, `ALGOLAB_ADMIN_SALT`, `ALGOLAB_PEPPER`. Supabase supplies `SUPABASE_URL` and
`SUPABASE_SERVICE_ROLE_KEY` to the function. No secrets belong in Git or frontend
assets. Legacy join secrets are used only by the old registration endpoint.

## Operational notes

- Student drafts and the retry outbox are namespaced by account in browser
  storage. Every submission has an idempotency UUID.
- The dashboard displays registered students only; it does not infer absence
  without a roster.
- Student history shows the latest 100 submissions; admin detail shows 200.
- Dashboard code/progress refreshes every 10 seconds while the tab is visible.
- Student heartbeats occur every 30 seconds in a visible tab.
- Keep credentials and student exports out of the public repository.

Validation includes isolated fixture API/browser tests for authentication,
cross-student access denial, duplicate retries, imports, offline drafts, logout,
admin password changes and safe code rendering; transactional DB aggregation checks are
rolled back. Production authentication and RLS privileges are verified separately.

## Shared PCs and interface language

- Both pages offer Korean/English UI selection, persisted locally or selected with `?lang=en`.
- `locale-en.js` translates UI and all Python/C problem descriptions. Student source code and names are preserved.
- “Reset this browser” removes only Algorithm Lab local/session storage, including all cached accounts and pending uploads after confirmation. It never deletes server records.
- Current sessions are revoked when online. Other open lab tabs are notified to clear their tab-local sessions and reload. Offline reset still removes local data.
- Python/C runtime downloads are retained; students do not need to download the compiler again.
- Verification: both languages, all 24 problem descriptions, grading, unchanged student code, pending-upload warning/cancel, offline reset, unrelated storage retention, and server record recovery.

## First-party website analytics (2026-09-19)

`site-analytics.sql` creates the dedicated RLS-protected `dju_site_visits` table,
service-role-only statistics RPC, and an hourly pg_cron retention job. The public
`site-visit` action accepts bounded page metadata and an idempotency UUID. It hashes
a random browser ID with the private pepper, strips referrer paths, and derives
IP from the hosted Cloudflare `cf-connecting-ip` header. The XFF chain includes
AWS proxy addresses and is deliberately not used. IP matching was checked against
the requesting connection; a spoofed XFF did not override it.

Only existing admin sessions can call `admin-site-stats` and `admin-site-visits`.
`/site-stats/` provides period summaries and paginated 100-row IP/CSV history.
`/js/site-analytics.js` is included on 41 public HTML pages, excludes admin/privacy,
honors DNT/GPC and local opt-out, and never sends queries, forms or student answers.
IP retention is 30 days; other visit records and browser IDs are limited to 365 days.
Hourly cleanup can lag the cutoff by up to one hour. `/privacy.html` explains this.
Counts represent observed JavaScript page views and distinct browser IDs, not
all HTTP traffic or verified individual people. Existing Google tags are separate.

### 단계별 실습 힌트

`practice-hints.js`는 Python/C/Java 선택에 따라 문법·함수 설명 → 문제별 풀이 순서 → 핵심 코드 빈칸 → 검증된 완성 예시의 네 단계를 표시합니다. 활성 72문항 모두에 언어별 완성 예시를 제공하며, 빈칸은 개별로 펼쳐 확인할 수 있습니다. 기존 답안·점수는 변경하지 않습니다. `hint-guides.js`는 문제별 세 단계와 경계 조건을, `hint-references.js`와 `java-hint-references.js`는 초보자가 읽기 쉬운 참조 풀이를 제공합니다.

검증 명령:

```powershell
node _services/algorithm-lab/tests/practice-hints.mjs
python _services/algorithm-lab/tests/hint-references.py
node _services/algorithm-lab/tests/hint-references.mjs
node _services/algorithm-lab/tests/hint-java-browser.cjs
node _services/algorithm-lab/tests/hints-browser.cjs
```

각 언어의 실제 실행기로 72문항·531개 원래 테스트를 확인합니다. Java와 UI 브라우저 검증은 Playwright와 Chrome을 사용하며, `NODE_PATH`로 기존 Playwright 설치 경로를 지정할 수 있습니다. UI 테스트는 격리된 계정·API·실행기 픽스처를 사용하여 단계 이동, 빈칸 복원, AI 힌트 이력, 실패 후 재시도와 모바일 배치를 확인합니다.


### Tiny AI hints (Google Gemini)

The authenticated `ai-hint` action sends only the current problem statement, source code, a bounded execution summary, and up to ten previously accepted hints to Google. Student identity, reference solutions and hidden test inputs/answers are excluded. Hint history is scoped to the current account/problem/language/UI locale in session storage. Code edits retain accepted hints but invalidate in-flight requests and old execution diagnostics; switching context cannot display a stale response.

Set `GEMINI_API_KEY` in Supabase Edge Function Secrets for project `tltrbkttwzvwghaplurl`. Do not put the key in frontend files or Git. Optional `ALGOLAB_HINT_MODEL` defaults to `gemini-3.7-flash`. Without a key the endpoint returns a translated unavailable message without calling Google.

The system prompt requests one short, actionable next hint in the selected UI language, no full solution or replacement function. On valid initial responses, continuations receive a second semantic review against the history: a paraphrase of the same repair must be replaced with new trace/boundary/reasoning information. Exact/text-similar duplicates are rejected and do not advance the displayed step. Each student request makes at most two provider calls, with a twelve-second timeout per call. The same budget covers transient failures and duplicate/incomplete responses. Persistent rate limits remain one request per 15-second bucket, 30 per student per UTC day, and 1,000 total per UTC day. The UI shows the cooldown and preserves earlier hints on failure; built-in steps remain available. Prompt instructions and checks reduce repetition and answer leakage but cannot guarantee semantic compliance from a generative model. Sanitized `reason` codes distinguish provider timeout, network failure, overload/rejection, repeated hints and unusable output. No API keys or upstream error bodies are returned.

Test: `node _services/algorithm-lab/tests/ai-hint.mjs`. This uses a mocked Gemini API; real-model verification requires the deployed secret.

## Java practice (2026-09-22)

All active problem IDs have Java 8 method contracts, starters and examples. The Java
editor uses class Solution with static methods; LabSupport supplies the same
helper algorithms and workspace data as the original exercises. ECJ 4.6.1 and
CheerpJ 4.3 compile and execute locally in a terminable worker. Exact long results,
array mutations, input preservation, floating tolerances and error line links
are checked. Indexed-access complexity constraints (P02) are pedagogical,
as with C; Java checks the results and time limit, not individual array reads.
Java hints provide the same four stages as Python/C, including individually
revealed key-code blanks and complete reference solutions for all 72 active problems.

Deployment order: apply java-migration.sql to the existing database, deploy the
algorithm-lab Edge Function, then publish the site. Existing identities, drafts
and submissions are retained. The state response advertises supported languages;
while an older backend is deployed, Java entries stay in the browser outbox and
do not block Python/C uploads. Java uses java:problem keys independently of C
and the legacy unprefixed Python keys, including restore/import/judge reminders.

Validation: node _services/algorithm-lab/tests/java-browser.cjs (Playwright + Chrome;
NODE_PATH can point at an existing Playwright installation). This runs the real
compiler/JVM, checks resubmission, diagnostics, long precision and mutation, and
compiles every problem's starter and all its grading cases. Existing examples,
locales, exercise-sync, judge-reminder, AI hint and instructor tests also apply.
Runtime/compiler licensing and sources are in algorithm-lab/vendor/java/README.md.
