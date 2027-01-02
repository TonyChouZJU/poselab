"""三关节速度分配、阻尼逆与零空间。角度输入用度，命令行参数按 run 的顺序。"""

import sys
from math import cos, dist, hypot, radians, sin, sqrt


def jacobian(q):
    px, py, theta = [0.0], [0.0], 0.0
    for length, angle in zip([210, 170, 120], q):
        theta += radians(angle)
        px.append(px[-1] + length * cos(theta))
        py.append(py[-1] + length * sin(theta))
    return [y - py[-1] for y in py[:-1]], [px[-1] - x for x in px[:-1]]


def dot(x, y):
    return sum(a * b for a, b in zip(x, y))


def run(q1, q2, q3, angle, speed, damping, budget, eta):
    """三关节角、方向、目标速率 mm/s、阻尼 mm/rad、总预算与零空间速率 rad/s。"""
    x, y = jacobian([q1, q2, q3])
    xx, xy, yy = dot(x, x), dot(x, y), dot(y, y)
    trace = xx + yy
    normal = [x[j] * y[k] - x[k] * y[j] for j, k in [(1, 2), (2, 0), (0, 1)]]
    w = hypot(*normal)
    major = sqrt((trace + hypot(xx - yy, 2 * xy)) / 2)
    vx, vy = speed * cos(radians(angle)), speed * sin(radians(angle))
    l2 = damping**2
    if w < 1e-6:
        # 秩 1 时 J⁺ = Jᵀ / tr(JJᵀ)，加阻尼只需改变分母。
        u, v, minor = vx / (trace + l2), vy / (trace + l2), 0
        normal = [float(i == 0) - (x[i] * x[0] + y[i] * y[0]) / trace for i in range(3)]
    else:
        det = w * w + l2 * (trace + l2)
        u = ((yy + l2) * vx - xy * vy) / det
        v = ((xx + l2) * vy - xy * vx) / det
        minor = w / major
    request = [a * u + b * v + eta * n / hypot(*normal) for a, b, n in zip(x, y, normal)]
    norm = hypot(*request)
    qdot = [a * (budget / norm if norm > budget else 1) for a in request]
    actual = [dot(x, qdot), dot(y, qdot)]
    return dist(actual, [vx, vy]), norm, minor, hypot(*actual)


if __name__ == "__main__":
    defaults = [15, 65, -55, 0, 60, 10, 1, 0]
    args = [float(x) for x in sys.argv[1:]] or defaults
    if len(args) != len(defaults):
        raise SystemExit("请按 run 的顺序输入全部参数，或不传参数使用默认值")
    names = [
        "速度跟踪误差 (mm/s)",
        "所需关节速率 (rad/s)",
        "最小奇异值 (mm/rad)",
        "实际末端速率 (mm/s)",
    ]
    for key, value in zip(names, run(*args)):
        print(f"{key} = {value:.6f}")
