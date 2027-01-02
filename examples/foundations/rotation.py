"""旋转次序与姿态差。角度输入用度，命令行参数按 run 的顺序。"""

import sys
from math import atan2, cos, degrees, dist, hypot, radians, sin, sqrt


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


def run(roll, pitch, yaw, offset, reach, order):
    """offset 同时加到滚转和偏航，reach 是沿局部 Y 的距离 mm。0 用 ZYX，1 用 XYZ。"""
    X, Y, Z = rotations(roll, pitch, yaw)
    R = mul(Z, mul(Y, X))
    X, Y, Z = rotations(roll + offset, pitch, yaw + offset)
    S = mul(X, mul(Y, Z)) if order else mul(Z, mul(Y, X))
    D = mul(list(zip(*R)), S)  # D = Rᵀ S
    twice_cos = sum(D[i][i] for i in range(3)) - 1
    twice_sin = hypot(D[2][1] - D[1][2], D[0][2] - D[2][0], D[1][0] - D[0][1])
    alpha = degrees(atan2(twice_sin, twice_cos))
    p = [0, reach, 0]
    gap = dist(apply(R, p), apply(S, p))
    weak = sqrt(1 - abs(sin(radians(pitch))))
    return alpha, gap, weak, hypot(offset, offset)


if __name__ == "__main__":
    defaults = [20, -30, 45, 10, 200, 0]
    args = [float(x) for x in sys.argv[1:]] or defaults
    if len(args) != len(defaults):
        raise SystemExit("请按 run 的顺序输入全部参数，或不传参数使用默认值")
    names = ["姿态差 (deg)", "标记点位移 (mm)", "最小奇异值", "角参数改变量 (deg)"]
    for key, value in zip(names, run(*args)):
        print(f"{key} = {value:.6f}")
