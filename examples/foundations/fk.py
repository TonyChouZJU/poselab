"""六轴正运动学和工具点敏感性。角度输入用度，命令行参数按 run 的顺序。"""

import sys
from math import cos, dist, hypot, radians, sin

LENGTHS = [190, 350, 245, 115, 76, 136]
AXES = "ZYYZYZ"


def mul(A, B):
    return [[sum(a * b for a, b in zip(row, col)) for col in zip(*B)] for row in A]


def forward(angles, lengths, offset):
    """用齐次矩阵连乘，保存基座到每个局部系的变换（局部坐标映射到基座）。"""
    T = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]
    frames = [T]
    for axis, q, d in zip(AXES, angles, lengths):
        c, s = cos(radians(q)), sin(radians(q))
        # R_axis(q) 右乘局部 T_z(d)，故 Y 转动时平移列也要转。
        if axis == "Z":
            local = [[c, -s, 0, 0], [s, c, 0, 0], [0, 0, 1, d], [0, 0, 0, 1]]
        else:
            local = [[c, 0, s, d * s], [0, 1, 0, 0], [-s, 0, c, d * c], [0, 0, 0, 1]]
        T = mul(T, local)
        frames.append(T)
    return [row[3] + offset * row[0] for row in T[:3]], frames


def run(q1, q2, q3, q4, q5, q6, joint, angle, offset, dl):
    """六个关节角、关节编号、零偏、工具偏心 mm、该节杆长偏差 mm。"""
    if joint not in range(1, 7):
        raise ValueError("关节编号应为 1 至 6")
    i = int(joint) - 1
    q = [q1, q2, q3, q4, q5, q6]
    p, frames = forward(q, LENGTHS, offset)
    axis_col = 2 if AXES[i] == "Z" else 1
    a = [row[axis_col] for row in frames[i][:3]]
    r = [p[k] - frames[i][k][3] for k in range(3)]
    tangent = [a[j] * r[k] - a[k] * r[j] for j, k in [(1, 2), (2, 0), (0, 1)]]
    predicted = [tangent[k] * radians(angle) + dl * frames[i + 1][k][2] for k in range(3)]
    d = LENGTHS.copy()
    q[i] += angle
    d[i] += dl
    actual, _ = forward(q, d, offset)
    delta = [a - b for a, b in zip(actual, p)]
    return dist(actual, p), hypot(*tangent), dist(delta, predicted), abs(angle)


if __name__ == "__main__":
    defaults = [30, -26, 116, -12, 61, 15, 2, 1, 0, 0]
    args = [float(x) for x in sys.argv[1:]] or defaults
    if len(args) != len(defaults):
        raise SystemExit("请按 run 的顺序输入全部参数，或不传参数使用默认值")
    names = ["工具点偏差 (mm)", "垂直力臂 (mm)", "线性化残差 (mm)", "姿态差 (deg)"]
    for key, value in zip(names, run(*args)):
        print(f"{key} = {value:.6f}")
