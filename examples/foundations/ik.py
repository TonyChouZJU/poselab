"""平面两杆的解析逆解与实际落点。角度输入用度，命令行参数按 run 的顺序。"""

import sys
from math import acos, atan2, copysign, cos, degrees, dist, floor, hypot, radians, sin


def solve(x, y, branch):
    r = hypot(x, y)
    reachable = 80 <= r <= 520
    c = (r * r - 300**2 - 220**2) / (2 * 300 * 220)
    # 越界时保留不可达标记，返回最近点的角度，原点沿正 X 投影。
    elbow = (-1 if branch else 1) * acos(max(-1, min(1, c)))
    shoulder = atan2(y, x) - atan2(220 * sin(elbow), 300 + 220 * cos(elbow))
    q = [degrees(atan2(sin(shoulder), cos(shoulder))), degrees(elbow)]
    return q, reachable


def tip(q, b=220):
    a, d = map(radians, q)
    return [300 * cos(a) + b * cos(a + d), 300 * sin(a) + b * sin(a + d)]


def run(x, y, branch, dx, step, dl):
    """目标 mm、分支 0 正 1 负、X 偏差 mm、角度步距、实际第二杆长偏差 mm。"""
    nominal, _ = solve(x, y, branch)
    q, reachable = solve(x + dx, y, branch)
    command = (
        [copysign(step * floor(abs(t) / step + 0.5 + 1e-10), t) for t in q] if step else q
    )
    actual = tip(command, 220 + dl)
    gap = 0 if reachable else dist(tip(q), [x + dx, y])
    change = hypot(*[(u - v + 180) % 360 - 180 for u, v in zip(q, nominal)])
    return dist(actual, [x, y]), gap, change, dist(tip(q), tip(command))


if __name__ == "__main__":
    defaults = [360, 170, 0, 2, 0.5, 0]
    args = [float(x) for x in sys.argv[1:]] or defaults
    if len(args) != len(defaults):
        raise SystemExit("请按 run 的顺序输入全部参数，或不传参数使用默认值")
    names = [
        "实际落点误差 (mm)",
        "测量目标缺口 (mm)",
        "逆解角变化 (deg)",
        "仅取整误差 (mm)",
    ]
    for key, value in zip(names, run(*args)):
        print(f"{key} = {value:.6f}")
