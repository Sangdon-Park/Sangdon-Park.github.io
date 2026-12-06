const tip = (hint, python, c, java = c) => ({hint, syntax: {python, c, java}});

const topics = {
  'F06-01-v3': [
    '1부터 n까지 더하기',
    tip('n이 3이면 1, 2, 3을 차례로 더합니다. 처음에는 더한 수가 하나도 없으니까, 함수 안에서 합을 담을 total을 0으로 시작하세요.',
      'total = 0', 'int total = 0;'),
    tip('반복 범위에 마지막 숫자 n이 들어가는지 확인하세요. n이 1일 때 반복 변수가 가질 값을 적어 보세요.',
      'for i in range(1, n + 1):', 'for (int i = 1; i <= n; ++i) { ... }'),
    tip('반복할 때마다 방금 본 수를 합에 보태세요. 반환문을 반복문 안에 두면 언제 함수가 끝나는지 확인해 보세요.',
      'total += i', 'total += i;'),
  ],
  'F06-01-v2': [
    '계단 오르기 바텀업',
    tip('n은 올라갈 계단 수입니다. 계단이 한 칸이면 한 걸음으로 올라가는 방법 한 가지뿐입니다. 함수 안에서 n이 1일 때부터 처리해 보세요.',
      'if n == 1:\n    return 1', 'if (n == 1) return 1;'),
    tip('높이를 배열의 위치로 쓰면 위치 0도 들어갑니다. 높이 n에 값을 적을 수 있을 만큼 칸을 준비하세요.',
      'dp = [0] * (n + 1)', 'long long dp[91] = {0};', 'long[] dp = new long[n + 1];'),
    tip('이미 채운 칸만 읽도록 작은 높이부터 올라가세요. 높이가 2일 때 반복문이 불필요하게 도는지도 보세요.',
      'for h in range(3, n + 1):', 'for (int h = 3; h <= n; ++h) { ... }'),
  ],
  'F06-02-v2': [
    '연속 부분합의 최댓값',
    tip('연속 구간에는 숫자가 하나 이상 있어야 합니다. a가 [-3, -2]라면 첫 후보는 -3 하나입니다. 첫 숫자 a[0]을 현재 구간의 합 current에 담으세요.',
      'current = a[0]', 'long long current = a[0];', 'long current = a[0];'),
    tip('지금 위치에서 새로 시작할 때와 앞 구간을 이어 갈 때의 합을 따로 적으세요. 두 값 중 큰 쪽을 고르는 구문입니다.',
      'max(x, y)', '(x > y ? x : y)', 'Math.max(x, y)'),
    tip('현재 위치에서 끝나는 구간의 합과 지금까지 찾은 최댓값을 각각 저장하세요. 더 좋은 값을 만났을 때만 기록을 바꾸세요.',
      'if current > best:', 'if (current > best) { ... }'),
  ],
  'F07-01': [
    '카드를 순서 있게 놓는 경우의 수',
    tip('n이 3, r이 2라면 카드 3장 중 2장을 순서 있게 놓습니다. 처음엔 카드가 모두 남아 있으니, 카드마다 사용 여부를 적을 칸부터 만드세요.',
      'used = [False] * n', 'int used[8] = {0};', 'boolean[] used = new boolean[n];'),
    tip('이미 쓴 카드를 다시 고르지 않도록 카드마다 표시를 둡니다. 반복 중에 표시를 검사해 건너뛸 수 있습니다.',
      'if used[i]: continue', 'if (used[i]) continue;'),
    tip('카드를 고를 때 표시하고, 그 선택에서 돌아오면 표시를 지웁니다. 두 대입이 각각 언제 필요한지 확인하세요.',
      'used[i] = True  # 돌아온 뒤 False', 'used[i] = 1;  /* 돌아온 뒤 0 */',
      'used[i] = true;  // 돌아온 뒤 false'),
  ],
  'F07-02': [
    '합이 목표인 부분집합의 수',
    tip('a가 [1, 2, 3]이고 목표 합이 3이라면, 처음엔 0번 칸의 숫자 1부터 살펴봅니다. 아직 고른 수가 없으니 칸 번호 i와 현재 합 total을 0으로 시작하세요.',
      'i, total = 0, 0', 'int i = 0, total = 0;'),
    tip('현재 위치가 배열의 끝을 지났는지 먼저 검사하세요. 그 시점에 지금까지 고른 합을 목표와 비교합니다.',
      'if i == len(a):', 'if (i == n) { ... }', 'if (i == a.length) { ... }'),
    tip('다음 칸을 볼 때는 위치를 하나 늘립니다. 이번 숫자를 고르지 않는 쪽에서는 현재 합을 그대로 넘겨 보세요.',
      'search(i + 1, total)', 'search(i + 1, total)'),
  ],
  'F07-03': [
    '이웃한 정점을 다른 색으로 칠하기',
    tip('graph[0][1]이 1이면 0번과 1번 점을 다른 색으로 칠해야 합니다. 먼저 점마다 색 번호를 적을 칸을 만들고, 아직 색을 안 칠한 상태를 0으로 표시하세요.',
      'colors = [0] * len(graph)', 'int colors[8] = {0};', 'int[] colors = new int[graph.length];'),
    tip('한 색 후보가 막혀도 다음 색을 살펴봐야 합니다. 색 번호를 하나씩 시험할 반복문을 준비하세요.',
      'for color in range(1, k + 1):', 'for (int color = 1; color <= k; ++color) { ... }'),
    tip('한 색을 시험하고 되돌아올 때 그 정점의 색 표시를 초기화하세요. 미지정 표시를 처음에 정해 두면 편합니다.',
      'colors[v] = 0  # 아직 칠하지 않음', 'colors[v] = 0;'),
  ],
  'F08-01': [
    '주어진 순서대로 방문한 왕복 비용',
    tip('방문 순서 route가 [0, 1, 2]이면 첫 이동은 0번에서 1번입니다. 각 이동의 비용을 차례로 더할 수 있도록, 누적 비용 total을 0으로 만드세요.',
      'total = 0', 'int total = 0;'),
    tip('방문 순서 배열에서 연달아 있는 값 두 개가 출발 도시와 도착 도시 번호입니다. 이 순서로 dist의 행과 열에 넣어 구간 비용을 읽으세요.',
      'dist[route[i]][route[i + 1]]', 'dist[route[i]][route[i + 1]]'),
    tip('마지막 도시 번호를 구해 첫 도시로 돌아가는 구간도 확인하세요. 도시가 한 개일 때도 마지막 칸을 안전하게 읽을 수 있습니다.',
      'route[-1]', 'route[n - 1]', 'route[route.length - 1]'),
  ],
  'F08-02': [
    '남은 작업 배정의 비용 하한',
    tip('next_row가 1이면 비용표 cost의 0번 사람은 배정이 끝났습니다. 1번 사람부터 한 명씩 보도록, next_row부터 시작하는 반복문을 써 보세요.',
      'for row in range(next_row, len(cost)):', 'for (int row = next_row; row < n; ++row)',
      'for (int row = next_row; row < cost.length; ++row)'),
    tip('현재 행에서 이미 맡긴 작업은 후보에서 빼세요. 배열 값이 1인 열을 지나가는 방법입니다.',
      'if used[col] == 1: continue', 'if (used[col] == 1) continue;'),
    tip('한 사람의 행을 끝낼 때 그 행의 가장 싼 값만 합에 보태세요. 다음 행에서도 원래의 used를 읽습니다.',
      'total += row_min', 'total += rowMin;'),
  ],
  'F08-03': [
    '작업을 중복 없이 배정하는 최소 비용',
    tip('cost[0][1]은 0번 사람이 1번 작업을 맡는 비용입니다. 한 작업은 한 사람만 맡을 수 있으니, 작업마다 배정 여부를 적을 used 배열부터 만드세요.',
      'used = [0] * len(cost)', 'int used[8] = {0};', 'int[] used = new int[cost.length];'),
    tip('used[col]이 1인 작업은 앞 사람이 맡았습니다. 그 작업은 건너뛰고, 아직 남은 작업을 맡겨 볼 때만 현재 비용에 cost[row][col]을 더하세요.',
      'next_cost = total + cost[row][col]', 'int nextCost = total + cost[row][col];'),
    tip('작업을 맡겨 볼 때 used[col]을 1로 바꾸고 다음 사람으로 넘어갑니다. 그 배정을 시험하고 돌아오면, 다음 후보를 보기 전에 0으로 되돌리세요.',
      'used[col] = 0', 'used[col] = 0;'),
  ],
  'F10-01-v2': [
    '입력 순서대로 두 기계에 작업 배정',
    tip('jobs가 [3, 2, 4]라면 첫 작업은 3만큼 걸립니다. 작업을 주기 전에는 두 기계가 모두 비어 있으니, 맡긴 시간의 합 left와 right를 각각 0으로 만드세요.',
      'left, right = 0, 0', 'int left = 0, right = 0;'),
    tip('작업을 앞에서부터 하나씩 읽어 누적 시간이 더 짧은 기계에 시간을 더하세요. 두 기계의 누적 시간이 같으면 첫 번째 기계에 더합니다.',
      'for job in jobs:', 'for (int i = 0; i < n; ++i) { ... }',
      'for (int job : jobs) { ... }'),
    tip('모든 배정이 끝난 뒤 두 기계의 합을 다시 비교하세요. 둘 중 늦게 끝나는 쪽의 시각을 반환합니다.',
      'max(left, right)', '(left > right ? left : right)', 'Math.max(left, right)'),
  ],
  'F10-02-v2': [
    '정해진 규칙에 따른 상자 무게 근사',
    tip('weights가 [6, 5, 5]라면 각 수는 물건 하나의 무게입니다. 순서대로 담은 합 total과 한 개만 담을 때의 최대 무게 single을 각각 0으로 만드세요.',
      'total, single = 0, 0', 'int total = 0, single = 0;'),
    tip('이번 물건의 무게 weight를 더해도 무게 제한 capacity 이하면 total에 더하세요. 혼자 담을 수 있는 물건 중 가장 큰 무게는 single에 따로 기록합니다.',
      'if total + weight <= capacity:', 'if (total + weight <= capacity) { ... }'),
    tip('실제로 차례로 담은 합과 물건 하나만 담은 후보는 서로 다른 결과입니다. 마지막에 둘의 무게를 비교하세요.',
      'max(total, single)', '(total > single ? total : single)', 'Math.max(total, single)'),
  ],
  'F10-03': [
    '정해진 규칙에 따른 정점 커버의 크기',
    tip('선 [0, 1]과 [1, 2]에는 1번 점이 둘 다 나옵니다. 한 번 고른 점을 기억할 수 있도록, n개 점의 선택 여부를 적는 chosen 배열부터 만드세요.',
      'chosen = [False] * n', 'int chosen[100] = {0};', 'boolean[] chosen = new boolean[n];'),
    tip('선의 두 끝점 번호를 u와 v에 담으세요. 두 끝점을 모두 아직 안 골랐을 때만 함께 고릅니다. 두 상태를 if문 하나에서 확인하세요.',
      'if not chosen[u] and not chosen[v]:', 'if (!chosen[u] && !chosen[v]) { ... }'),
    tip('각 점이 선택됐는지 배열에 기록하세요. 새로 선택했을 때만 개수를 늘리면 뒤에서 중복 집계하지 않습니다.',
      'chosen[u] = True', 'chosen[u] = 1;', 'chosen[u] = true;'),
  ],
  'F11-01': [
    '상하좌우 이동 거리',
    tip('(0, 0)에서 (3, 2)로 가려면 가로로 3칸, 세로로 2칸 움직입니다. 먼저 가로 좌표 x2에서 x1을 뺀 뒤, 그 절댓값을 dx에 담으세요.',
      'dx = abs(x2 - x1)', 'int dx = abs(x2 - x1);', 'int dx = Math.abs(x2 - x1);'),
    tip('가로 이동량과 세로 이동량을 두 변수에 담아 보세요. 한 방향을 움직이지 않는 예제도 직접 계산합니다.',
      'dy = abs(y2 - y1)', 'int dy = abs(y2 - y1);', 'int dy = Math.abs(y2 - y1);'),
    tip('출발점과 도착점이 같은 예를 먼저 넣어 보세요. 가로와 세로의 차이가 같은 값인지 별도로 확인할 수 있습니다.',
      'if x1 == x2 and y1 == y2:', 'if (x1 == x2 && y1 == y2) { ... }'),
  ],
  'F11-02': [
    '가까운 미방문 도시부터 방문하는 순회',
    tip('dist는 도시 사이의 이동 비용표입니다. 0번 도시에서 출발하니, 도시마다 들렀는지 기록할 배열을 만들고 0번만 방문한 것으로 표시하세요.',
      'visited = [False] * len(dist)\nvisited[0] = True', 'int visited[9] = {0};\nvisited[0] = 1;',
      'boolean[] visited = new boolean[dist.length];\nvisited[0] = true;'),
    tip('아직 방문하지 않은 도시만 후보로 두세요. 현재 도시를 행, 후보 도시를 열에 넣으면 이동 비용입니다. 비용이 같으면 작은 도시 번호를 고르세요.',
      'dist[current][city]', 'dist[current][city]'),
    tip('마지막으로 방문한 도시에 도착하면 아직 출발 도시로 돌아간 비용이 빠져 있습니다. 거리표에서 도착 열이 0인 값을 찾으세요.',
      'dist[current][0]', 'dist[current][0]'),
  ],
  'F11-03': [
    '새 후보를 받아들일지 판단하기',
    tip('current는 현재 비용, candidate는 새 비용입니다. 지금 10이고 새 비용이 8이면 바꿔도 되니 1을 돌려줍니다. 함수 안에서 새 비용이 현재 이하인 경우부터 써 보세요.',
      'if candidate <= current:\n    return 1', 'if (candidate <= current) return 1;'),
    tip('온도가 0인 경우에는 나눗셈에 들어가기 전에 분기하세요. 이후 지수 함수에는 문제에서 정한 값을 넘깁니다.',
      'if temp == 0:', 'if (temp == 0.0) { ... }'),
    tip('u가 수락 확률과 정확히 같은 예를 생각해 보세요. 문제의 비교 규칙에 따라 부등호를 결정합니다.',
      'if u < probability:', 'if (u < probability) { ... }'),
  ],
};

const errorHints = tip('오류로 표시된 줄과 바로 앞 줄부터 보세요. 조건문이라면 괄호와 블록 시작 위치를 확인해 보세요.',
  'if condition:', 'if (condition) { ... }');

const starterDetails = {
  'F06-01-v3': 'total = 0은 아직 아무 수도 더하지 않았다는 뜻입니다. 앞으로 반복문에서 더한 값은 이 변수에 쌓입니다.',
  'F06-01-v2': 'n이 1일 때만 아래 return 1을 실행합니다. return 1을 if 안에 두면 다른 높이는 그 아래에서 계속 처리할 수 있습니다.',
  'F06-02-v2': 'a[0]으로 첫 숫자를 읽어 current에 넣으세요. 예를 들어 첫 숫자가 -3이면 current도 -3에서 시작합니다.',
  'F07-01': '카드 한 장마다 배열에 칸 하나를 씁니다. 카드 1을 적는 첫 칸을 포함해, 모든 칸을 아직 안 쓴 상태로 준비하세요.',
  'F07-02': 'i는 다음으로 볼 배열의 자리 번호입니다. 첫 자리 번호인 0을 넣고, 아직 안 골랐으니 합 total에도 0을 넣으세요.',
  'F07-03': 'colors[0]은 0번 점의 색 번호를 적는 칸입니다. 점마다 한 칸을 만들고, 처음 색 번호는 모두 0으로 둡니다.',
  'F08-01': 'total에 0을 넣고 시작하세요. [0, 1, 2]라면 첫 이동 비용 dist[0][1]부터 나중에 이 변수에 더합니다.',
  'F08-02': 'next_row가 1이고 사람이 3명이면 row는 1, 2 순서로 움직입니다. 각 사람의 비용을 고르는 코드는 반복문 안에 채우게 됩니다.',
  'F08-03': 'used[0]은 0번 작업을 벌써 맡겼는지 적는 칸입니다. 첫 상태에는 맡긴 작업이 없으니 모든 값을 0으로 채웁니다.',
  'F10-01-v2': 'left에는 첫 번째 기계에 맡긴 시간을, right에는 두 번째 기계에 맡긴 시간을 쌓습니다. 둘 다 0에서 시작하세요.',
  'F10-02-v2': 'total은 지금까지 담은 여러 물건의 무게 합, single은 물건 하나만 담았을 때의 후보 무게입니다. 두 값을 따로 0으로 시작합니다.',
  'F10-03': 'chosen[0]은 0번 점을 골랐는지 기억하는 칸입니다. 시작할 때는 어떤 점도 안 골랐으니 모든 칸을 미선택으로 채웁니다.',
  'F11-01': '가로 좌표끼리 뺀 값 x2 - x1의 절댓값을 dx에 담습니다. 예를 들어 3에서 0으로 움직이면 차이는 -3이고 dx는 3입니다.',
  'F11-02': '첫 줄에서 모든 도시를 미방문으로 준비합니다. 그 아래 줄에서 출발한 0번 도시의 칸만 방문으로 바꾸세요.',
  'F11-03': 'if 바로 아래의 return 1을 예시처럼 한 단계 더 안쪽에 쓰세요. <=를 쓰면 두 비용이 같은 경우도 조건에 들어갑니다.',
};

const starterPlacement = {
  python: '함수 안의 안내 주석 바로 아래에 적으세요. 첫 줄은 공백 4칸을 들여씁니다.',
  c: '함수의 중괄호 안에서 안내 주석 바로 아래에 적으세요.',
  java: '메서드의 중괄호 안에서 안내 주석 바로 아래에 적으세요.',
};

function conditionalReturnOne(condition) {
  const code = 'if (' + condition + ') {\n    return 1;\n}';
  return {c: code, java: code};
}

const expandedStarterCode = {
  'F06-01-v2': conditionalReturnOne('n == 1'),
  'F07-02': {python: 'i = 0\ntotal = 0'},
  'F08-02': {
    python: 'for row in range(next_row, len(cost)):\n    pass  # 사람 한 명의 비용을 구할 자리',
    c: 'for (int row = next_row; row < n; ++row) {\n    // 사람 한 명의 비용을 구할 자리\n}',
    java: 'for (int row = next_row; row < cost.length; ++row) {\n    // 사람 한 명의 비용을 구할 자리\n}',
  },
  'F10-01-v2': {python: 'left = 0\nright = 0'},
  'F10-02-v2': {python: 'total = 0\nsingle = 0'},
  'F11-03': conditionalReturnOne('candidate <= current'),
};

function starterExamples(id, syntax) {
  const expanded = expandedStarterCode[id];
  return Object.fromEntries(Object.entries(syntax).map(([language, initial]) => {
    const example = expanded?.[language] ?? initial;
    return [language, {
      hint: starterPlacement[language] + ' ' + starterDetails[id],
      syntax: example.split('\n').map(line => '    ' + line).join('\n'),
    }];
  }));
}

export const timedProblemIds = Object.freeze(Object.keys(topics));
export const timedStarterDetailId = 4;
export const timedHintBank = {
  problems: Object.fromEntries(Object.entries(topics).map(([id, [, ...hints]]) => [id, hints])),
  starterDetails: Object.fromEntries(Object.entries(topics).map(([id, [, first]]) => [id, starterExamples(id, first.syntax)])),
  error: errorHints,
};

export const syntaxExamples = {
  loop: {python:'for i in range(n):', c:'for (int i = 0; i < n; ++i) { ... }', java:'for (int i = 0; i < n; ++i) { ... }'},
  inclusive_loop: {python:'for i in range(1, n + 1):', c:'for (int i = 1; i <= n; ++i) { ... }', java:'for (int i = 1; i <= n; ++i) { ... }'},
  while: {python:'while condition:', c:'while (condition) { ... }', java:'while (condition) { ... }'},
  condition: {python:'if condition:', c:'if (condition) { ... }', java:'if (condition) { ... }'},
  array: {python:'values = [0] * n', c:'int values[MAX_N] = {0};', java:'int[] values = new int[n];'},
  index: {python:'value = values[i]', c:'int value = values[i];', java:'int value = values[i];'},
  matrix: {python:'value = table[row][col]', c:'int value = table[row][col];', java:'int value = table[row][col];'},
  recur: {python:'result = search(i + 1)', c:'int result = search(i + 1);', java:'int result = search(i + 1);'},
  continue: {python:'if used[i]: continue', c:'if (used[i]) continue;', java:'if (used[i]) continue;'},
  maximum: {python:'max(x, y)', c:'(x > y ? x : y)', java:'Math.max(x, y)'},
  minimum: {python:'min(x, y)', c:'(x < y ? x : y)', java:'Math.min(x, y)'},
  count: {python:'count += 1', c:'count += 1;', java:'count += 1;'},
  accumulator: {python:'total = 0', c:'int total = 0;', java:'int total = 0;'},
  append: {python:'path.append(x)', c:'path[length++] = x;', java:'path.add(x);'},
  pop: {python:'path.pop()', c:'--length;', java:'path.remove(path.size() - 1);'},
  absolute: {python:'abs(x)', c:'abs(x)', java:'Math.abs(x)'},
  exponent: {python:'math.exp(x)', c:'exp(x)', java:'Math.exp(x)'},
  return: {python:'return value', c:'return value;', java:'return value;'},
};

export function hintChoices(input) {
  const [task] = topics[input.problem];
  const hints = timedHintBank.problems[input.problem];
  const list = input.execution === 'error' ? [...hints, timedHintBank.error] : hints;
  const options = Object.fromEntries(list.map(({hint, syntax}, i) => [String(i), {hint, syntax: syntax[input.language]}]));
  return {task, options};
}
