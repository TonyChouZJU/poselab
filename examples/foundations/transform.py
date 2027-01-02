"""局部偏航与世界系平移误差。角度输入用度，命令行参数按 run 的顺序。"""

import sys
from math import cos, dist, radians, sin


def mul(A, B):
    return [[sum(a * b for a, b in zip(row, col)) for col in zip(*B)] for row in A]


def apply(R, p):
    return [sum(a * b for a, b in zip(row, p)) for row in R]


def rotations(roll, pitch, yaw):
    x, y, z = map(radians, (roll, pitch, yaw))
    X = [[1, 0, 0], [0, cos(x), -sin(x)], [0, sin(x), cos(x)]]
    Y = [[cos(y), 0, sin(y)], [0, 1, 0], [-sin(y), 0, cos(y)]]
    Z = [[cos(z), -sin(z), 0], [sin(z), cos(z), 0], [0, 0, 1]]
    return X, Y, Z


def run(tx, ty, tz, roll, pitch, yaw, angle, dx, scale):
    """真值平移 mm 和欧拉角、局部 Z 转角误差、世界 X 偏差 mm、距离倍率。"""
    t = [tx, ty, tz]
    X, Y, Z = rotations(roll, pitch, yaw)
    R = mul(Z, mul(Y, X))
    delta = rotations(0, 0, angle)[2]
    p = [scale * x for x in (80, 50, 40)]
    goal = [a + b for a, b in zip(apply(R, p), t)]
    estimate = [a + b for a, b in zip(apply(mul(R, delta), p), t)]
    estimate[0] += dx
    naive = [a + b for a, b in zip(p, t)]
    inverse_error = dist(apply(list(zip(*R)), t), t)
    return (
        dist(estimate, goal),
        dist(estimate[:2], goal[:2]),
        dist(naive, goal),
        inverse_error,
    )


if __name__ == "__main__":
    defaults = [120, 50, 80, 20, -30, 45, 1, 0, 1]
    args = [float(x) for x in sys.argv[1:]] or defaults
    if len(args) != len(defaults):
        raise SystemExit("请按 run 的顺序输入全部参数，或不传参数使用默认值")
    names = ["落点误差 (mm)", "水平误差 (mm)", "漏乘旋转 (mm)", "逆变换漏旋转 (mm)"]
    for key, value in zip(names, run(*args)):
        print(f"{key} = {value:.6f}")
