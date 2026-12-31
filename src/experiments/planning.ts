import { steps, result, type Run, type Terrain } from './signals'

export function search(gap: number, radius: number, wall: number): Terrain {
  const cols = 25,
    rows = 15,
    start = 7 * cols + 3,
    goal = 7 * cols + 21
  const cells = steps(rows * cols, (i) => i)
  const x = (i: number) => i % cols,
    y = (i: number) => Math.floor(i / cols)
  const blocked = cells.filter(
    (i) => x(i) === wall && Math.abs(y(i) - 7) > (gap - 1) / 2 && y(i) >= 3 && y(i) <= 11,
  )
  const margin = cells.filter(
    (i) =>
      !blocked.includes(i) &&
      (Math.min(x(i), cols - 1 - x(i), y(i), rows - 1 - y(i)) < radius ||
        blocked.some((p) => Math.max(Math.abs(x(p) - x(i)), Math.abs(y(p) - y(i))) <= radius)),
  )
  const unavailable = new Set([...margin, ...blocked])
  const distance = cells.map(() => Infinity),
    parent = cells.map(() => -1)
  distance[start] = 0
  const queue = new Set([start]),
    closed: number[] = [],
    path: number[] = []
  const cost = (a: number) => distance[a] + Math.abs(x(goal) - x(a)) + Math.abs(y(goal) - y(a))
  while (queue.size) {
    const a = [...queue].reduce((a, b) => (cost(a) <= cost(b) ? a : b))
    queue.delete(a)
    closed.push(a)
    if (a === goal) {
      for (let i = goal; i !== -1; i = parent[i]) path.unshift(i)
      break
    }
    for (const b of [a + 1, a - 1, a + cols, a - cols]) {
      if (
        b < 0 ||
        b >= cells.length ||
        Math.abs(x(b) - x(a)) > 1 ||
        unavailable.has(b) ||
        distance[b] <= distance[a] + 1
      )
        continue
      distance[b] = distance[a] + 1
      parent[b] = a
      queue.add(b)
    }
  }
  return { cols, rows, path, closed, blocked, margin }
}
export const planning = {
  astar: ([gap, radius, wall]) => {
    const map = search(gap, radius, wall)
    const n = map.path.length - 1
    return {
      ...result(
        '配置空间搜索',
        '列',
        '行',
        1,
        [],
        'A* 搜索',
        'f(n)=g(n)+h(n)',
        'h=|x-21|+|y-7|',
        n < 0 ? '无可行路径' : n > 18 ? '需要绕行' : '可直行',
        ['占用边长', 2 * radius + 1, '格'],
        ['最短路径', n < 0 ? '—' : n, '步'],
        ['展开节点', map.closed.length],
      ),
      map,
    }
  },
} satisfies Record<string, Run>
