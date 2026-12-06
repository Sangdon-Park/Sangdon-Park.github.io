const tip = (hint, python, c, java = c) => ({hint, syntax: {python, c, java}});

const topics = {
  'F06-01-v3': [
    '1부터 n까지 더하기',
    tip('합을 담을 변수를 반복문 밖에서 0으로 준비하세요. 반복문이 한 번도 돌지 않는 입력도 확인해 보세요.',
      'total = 0', 'int total = 0;'),
    tip('반복 범위에 마지막 숫자 n이 들어가는지 확인하세요. n이 1일 때 반복 변수가 가질 값을 적어 보세요.',
      'for i in range(1, n + 1):', 'for (int i = 1; i <= n; ++i) { ... }'),
    tip('반복할 때마다 방금 본 수를 합에 보태세요. 반환문을 반복문 안에 두면 언제 함수가 끝나는지 확인해 보세요.',
      'total += i', 'total += i;'),
  ],
  'F06-01-v2': [
    '계단 오르기 바텀업',
    tip('높이 1을 먼저 처리하세요. 이 경우 존재하지 않는 두 번째 높이의 칸을 읽지 않아도 됩니다.',
      'if n == 1:', 'if (n == 1) { ... }'),
    tip('높이를 배열의 위치로 쓰면 위치 0도 들어갑니다. 높이 n에 값을 적을 수 있을 만큼 칸을 준비하세요.',
      'dp = [0] * (n + 1)', 'long long dp[91] = {0};', 'long[] dp = new long[n + 1];'),
    tip('이미 채운 칸만 읽도록 작은 높이부터 올라가세요. 높이가 2일 때 반복문이 불필요하게 도는지도 보세요.',
      'for h in range(3, n + 1):', 'for (int h = 3; h <= n; ++h) { ... }'),
  ],
  'F06-02-v2': [
    '연속 부분합의 최댓값',
    tip('배열에서 적어도 한 원소를 골라야 합니다. 전부 음수일 때도 첫 원소를 후보에 넣어 보세요.',
      'first = a[0]', 'long long first = a[0];', 'long first = a[0];'),
    tip('지금 위치에서 새로 시작할 때와 앞 구간을 이어 갈 때의 합을 따로 적으세요. 두 값 중 큰 쪽을 고르는 구문입니다.',
      'max(x, y)', '(x > y ? x : y)', 'Math.max(x, y)'),
    tip('현재 위치에서 끝나는 구간의 합과 지금까지 찾은 최댓값을 각각 저장하세요. 더 좋은 값을 만났을 때만 기록을 바꾸세요.',
      'if current > best:', 'if (current > best) { ... }'),
  ],
  'F07-01': [
    '카드를 순서 있게 놓는 경우의 수',
    tip('함수에서 이미 채운 자리 수를 세어 보세요. 목표 자리 수에 도달했을 때는 완성한 배치 한 가지를 처리합니다.',
      'if depth == r:', 'if (depth == r) { ... }'),
    tip('이미 쓴 카드를 다시 고르지 않도록 카드마다 표시를 둡니다. 반복 중에 표시를 검사해 건너뛸 수 있습니다.',
      'if used[i]: continue', 'if (used[i]) continue;'),
    tip('카드를 고를 때 표시하고, 그 선택에서 돌아오면 표시를 지웁니다. 두 대입이 각각 언제 필요한지 확인하세요.',
      'used[i] = True  # 돌아온 뒤 False', 'used[i] = 1;  /* 돌아온 뒤 0 */',
      'used[i] = true;  // 돌아온 뒤 false'),
  ],
  'F07-02': [
    '합이 목표인 부분집합의 수',
    tip('숫자의 값과 배열의 위치를 구분하세요. 값이 같아도 위치가 다르면 각각 고르거나 건너뜁니다.',
      'x = a[i]', 'int x = a[i];'),
    tip('현재 위치가 배열의 끝을 지났는지 먼저 검사하세요. 그 시점에 지금까지 고른 합을 목표와 비교합니다.',
      'if i == len(a):', 'if (i == n) { ... }', 'if (i == a.length) { ... }'),
    tip('다음 칸을 볼 때는 위치를 하나 늘립니다. 이번 숫자를 고르지 않는 쪽에서는 현재 합을 그대로 넘겨 보세요.',
      'search(i + 1, total)', 'search(i + 1, total)'),
  ],
  'F07-03': [
    '이웃한 정점을 다른 색으로 칠하기',
    tip('정점 두 개가 이웃인지 먼저 확인하세요. 그래프 표에서는 두 정점 번호를 행과 열에 넣으면 됩니다.',
      'graph[v][u]', 'graph[v][u]'),
    tip('한 색 후보가 막혀도 다음 색을 살펴봐야 합니다. 색 번호를 하나씩 시험할 반복문을 준비하세요.',
      'for color in range(1, k + 1):', 'for (int color = 1; color <= k; ++color) { ... }'),
    tip('한 색을 시험하고 되돌아올 때 그 정점의 색 표시를 초기화하세요. 미지정 표시를 처음에 정해 두면 편합니다.',
      'colors[v] = 0  # 아직 칠하지 않음', 'colors[v] = 0;'),
  ],
  'F08-01': [
    '주어진 순서대로 방문한 왕복 비용',
    tip('방문 순서 배열에 든 값이 실제 도시 번호입니다. 현재 위치와 다음 위치의 값을 각각 꺼내 보세요.',
      'u, v = route[i], route[i + 1]', 'int u = route[i], v = route[i + 1];'),
    tip('두 도시 번호를 거리표에 넣을 때 이동 방향을 지키세요. 출발 도시가 행, 도착 도시가 열입니다.',
      'dist[from_city][to_city]', 'dist[fromCity][toCity]'),
    tip('마지막 도시 번호를 구해 첫 도시로 돌아가는 구간도 확인하세요. 도시가 한 개일 때도 마지막 칸을 안전하게 읽을 수 있습니다.',
      'route[-1]', 'route[n - 1]', 'route[route.length - 1]'),
  ],
  'F08-02': [
    '남은 작업 배정의 비용 하한',
    tip('이미 배정한 사람의 행은 지나가세요. 남은 사람을 보는 반복문은 next_row부터 시작합니다.',
      'for row in range(next_row, len(cost)):', 'for (int row = next_row; row < n; ++row) { ... }',
      'for (int row = next_row; row < cost.length; ++row) { ... }'),
    tip('현재 행에서 이미 맡긴 작업은 후보에서 빼세요. 배열 값이 1인 열을 지나가는 방법입니다.',
      'if used[col] == 1: continue', 'if (used[col] == 1) continue;'),
    tip('한 사람의 행을 끝낼 때 그 행의 가장 싼 값만 합에 보태세요. 다음 행에서도 원래의 used를 읽습니다.',
      'total += row_min', 'total += rowMin;'),
  ],
  'F08-03': [
    '작업을 중복 없이 배정하는 최소 비용',
    tip('현재 사람에게 맡길 수 있는 작업을 차례로 보세요. 앞 사람에게 이미 맡긴 작업은 건너뜁니다.',
      'if used[col]: continue', 'if (used[col]) continue;'),
    tip('작업 하나를 맡겨 보면서 비용을 더합니다. 현재 사람의 행과 선택한 작업의 열이 맞는지 확인하세요.',
      'next_cost = total + cost[row][col]', 'int nextCost = total + cost[row][col];'),
    tip('한 배정 후보를 시험한 뒤 사용 표시를 지우세요. 다음 후보를 볼 때 이전 선택의 표시가 남아 있으면 안 됩니다.',
      'used[col] = False', 'used[col] = 0;', 'used[col] = false;'),
  ],
  'F10-01-v2': [
    '입력 순서대로 두 기계에 작업 배정',
    tip('두 기계에 맡긴 작업 시간의 합을 두 변수에 기록하세요. 두 합을 비교할 때 같은 경우까지 어느 분기로 갈지 확인합니다.',
      'if left <= right:', 'if (left <= right) { ... }'),
    tip('입력에 적힌 순서대로 작업을 하나씩 보세요. 각 작업은 한쪽 기계의 합에 한 번만 더해집니다.',
      'for job in jobs:', 'for (int i = 0; i < n; ++i) { ... }',
      'for (int job : jobs) { ... }'),
    tip('모든 배정이 끝난 뒤 두 기계의 합을 다시 비교하세요. 둘 중 늦게 끝나는 쪽의 시각을 반환합니다.',
      'max(left, right)', '(left > right ? left : right)', 'Math.max(left, right)'),
  ],
  'F10-02-v2': [
    '정해진 규칙에 따른 상자 무게 근사',
    tip('물건을 넣기 전 현재 무게에 그 물건을 더한 값을 확인하세요. 용량과 같은 경우도 넣을 수 있습니다.',
      'if total + weight <= capacity:', 'if (total + weight <= capacity) { ... }'),
    tip('물건 한 개만 담는 후보는 별도의 무게로 기록하세요. 더 무거우면서도 용량 안에 들어오는 물건을 찾습니다.',
      'if best_single < weight <= capacity:', 'if (weight > bestSingle && weight <= capacity) { ... }'),
    tip('실제로 차례로 담은 합과 물건 하나만 담은 후보는 서로 다른 결과입니다. 마지막에 둘의 무게를 비교하세요.',
      'max(total, best_single)', '(total > bestSingle ? total : bestSingle)', 'Math.max(total, bestSingle)'),
  ],
  'F10-03': [
    '정해진 규칙에 따른 정점 커버의 크기',
    tip('현재 선의 양 끝점 번호를 먼저 꺼내세요. 같은 번호가 뒤에서 다시 나와도 선택 상태는 같은 칸에서 읽습니다.',
      'u, v = edge', 'int u = edges[i][0], v = edges[i][1];'),
    tip('두 점을 새로 고르려면 두 끝점이 모두 미선택이어야 합니다. 두 상태를 동시에 검사하는 구문입니다.',
      'if not chosen[u] and not chosen[v]:', 'if (!chosen[u] && !chosen[v]) { ... }'),
    tip('각 점이 선택됐는지 배열에 기록하세요. 새로 선택했을 때만 개수를 늘리면 뒤에서 중복 집계하지 않습니다.',
      'chosen[u] = True', 'chosen[u] = 1;', 'chosen[u] = true;'),
  ],
  'F11-01': [
    '상하좌우 이동 거리',
    tip('가로 좌표끼리 먼저 빼 보세요. 음수 좌표가 들어와도 이동량은 음수가 될 수 없으므로 절댓값을 사용합니다.',
      'abs(x2 - x1)', 'abs(x2 - x1)', 'Math.abs(x2 - x1)'),
    tip('가로 이동량과 세로 이동량을 두 변수에 담아 보세요. 한 방향을 움직이지 않는 예제도 직접 계산합니다.',
      'dy = abs(y2 - y1)', 'int dy = abs(y2 - y1);', 'int dy = Math.abs(y2 - y1);'),
    tip('출발점과 도착점이 같은 예를 먼저 넣어 보세요. 가로와 세로의 차이가 같은 값인지 별도로 확인할 수 있습니다.',
      'if x1 == x2 and y1 == y2:', 'if (x1 == x2 && y1 == y2) { ... }'),
  ],
  'F11-02': [
    '가까운 미방문 도시부터 방문하는 순회',
    tip('다음 도시 후보를 볼 때 아직 방문하지 않은 도시만 남기세요. 방문 표시 배열을 반복문 안에서 확인합니다.',
      'if visited[city]: continue', 'if (visited[city]) continue;'),
    tip('현재 도시를 행, 후보 도시를 열에 넣어 거리를 읽으세요. 비용이 같은 후보를 만나면 작은 도시 번호를 유지합니다.',
      'dist[current][city]', 'dist[current][city]'),
    tip('마지막으로 방문한 도시에 도착하면 아직 출발 도시로 돌아간 비용이 빠져 있습니다. 거리표에서 도착 열이 0인 값을 찾으세요.',
      'dist[current][0]', 'dist[current][0]'),
  ],
  'F11-03': [
    '새 후보를 받아들일지 판단하기',
    tip('새 후보의 비용이 작거나 같으면 수락 확률을 계산할 필요가 없습니다. 등호가 조건에 들어가는지 확인하세요.',
      'if candidate <= current:', 'if (candidate <= current) { ... }'),
    tip('온도가 0인 경우에는 나눗셈에 들어가기 전에 분기하세요. 이후 지수 함수에는 문제에서 정한 값을 넘깁니다.',
      'if temp == 0:', 'if (temp == 0.0) { ... }'),
    tip('u가 수락 확률과 정확히 같은 예를 생각해 보세요. 문제의 비교 규칙에 따라 부등호를 결정합니다.',
      'if u < probability:', 'if (u < probability) { ... }'),
  ],
};

const errorHints = tip('오류로 표시된 줄과 바로 앞 줄부터 보세요. 조건문이라면 괄호와 블록 시작 위치를 확인해 보세요.',
  'if condition:', 'if (condition) { ... }');

export const timedProblemIds = Object.freeze(Object.keys(topics));
export const timedHintBank = {
  problems: Object.fromEntries(Object.entries(topics).map(([id, [, ...hints]]) => [id, hints])),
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
