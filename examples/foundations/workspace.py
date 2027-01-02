"""带肘限的圆环与工位覆盖。角度输入用度，命令行参数按 run 的顺序。"""

import sys
from math import cos, hypot, radians, sin


def run(shoulder, elbow, a, b, limit, radius, size):
    """当前肩、肘角，杆长 mm，肘角绝对值上限，工位中心距离和工件半径 mm。"""
    # 工作空间统计所有允许构型，单个姿态不会改变边界。
    if min(a, b) <= 0 or not 0 <= limit <= 180 or min(size, radius) < 0:
        raise ValueError("检查杆长、限位和半径")
    beta = radians(limit)
    inner = hypot(a + b * cos(beta), b * sin(beta))
    if inner < 1e-9:
        inner = 0.0
    outer = a + b
    gap = max(0, inner - radius, radius - outer)
    margin = outer - radius
    if inner > 0:
        margin = min(margin, radius - inner)
    ratio = 50 * (1 - cos(beta))
    return ratio, inner, gap, margin - size


if __name__ == "__main__":
    defaults = [35, 65, 300, 220, 135, 250, 40]
    args = [float(x) for x in sys.argv[1:]] or defaults
    if len(args) != len(defaults):
        raise SystemExit("请按 run 的顺序输入全部参数，或不传参数使用默认值")
    names = ["面积保留率 (%)", "最近半径 (mm)", "中心距离缺口 (mm)", "覆盖余量 (mm)"]
    for key, value in zip(names, run(*args)):
        print(f"{key} = {value:.6f}")
