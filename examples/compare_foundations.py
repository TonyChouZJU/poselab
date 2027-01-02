"""让每条曲线只变化一个输入。用 python3 compare_foundations.py > results.csv 保存。"""

import csv
import sys

from foundations import feedback, fk, ik, jacobian, rotation, transform, workspace


def main():
    out = csv.writer(sys.stdout)
    out.writerow(["课程", "变化量", "输入值", "指标一", "读数一", "指标二", "读数二"])

    def record(lesson, axis, x, a, b):
        out.writerow([lesson, axis, x, a[0], round(a[1], 6), b[0], round(b[1], 6)])

    # 固定延迟 8 × 50 ms，观察增益越过线性稳定边界后小车的振荡。
    for k in [1, 2, 3, 3.7, 4, 5, 6]:
        rms, _, over, _ = feedback.run(k, 60, 0, 0, 8, 0)
        record(
            "反馈", "增益 (1/s)", k, ("末秒 RMSE (cm)", rms), ("最大超调均值 (cm)", over)
        )

    # 在不同的俯仰姿态上，让滚转和偏航同时增加 10°。
    for pitch in [-90, -45, 0, 45, 80, 89, 90]:
        angle, dist, _, _ = rotation.run(0, pitch, 0, 10, 200, 0)
        record("旋转", "俯仰 (°)", pitch, ("姿态差 (°)", angle), ("标记点位移 (mm)", dist))

    # 保持局部偏航误差 1°，只改变相机到目标的距离。
    for scale in range(1, 7):
        total, xy, _, _ = transform.run(120, 50, 80, 20, -30, 45, 1, 0, scale)
        record("变换", "距离倍率", scale, ("落点误差 (mm)", total), ("水平误差 (mm)", xy))

    # 工件中心在 250 mm 处，半径 40 mm。检查边缘何时开始越界。
    for limit in [180, 150, 140, 135, 130, 120, 100]:
        _, _, gap, margin = workspace.run(35, 65, 300, 220, limit, 250, 40)
        record(
            "工作空间", "肘角上限 (°)", limit, ("中心缺口 (mm)", gap), ("余量 (mm)", margin)
        )

    # 每次只有一个关节带 1° 零偏，工具在末轴上。
    for joint in range(1, 7):
        err, arm, _, _ = fk.run(30, -26, 116, -12, 61, 15, joint, 1, 0, 0)
        record("FK", "关节编号", joint, ("工具点偏差 (mm)", err), ("垂直力臂 (mm)", arm))

    # 真实工件在 519 mm，外边界在 520 mm，改变测量偏差。
    for dx in [-5, -2, 0, 1, 2, 5]:
        err, gap, _, _ = ik.run(519, 0, 0, dx, 0, 0)
        record(
            "IK", "X 偏差 (mm)", dx, ("实际落点误差 (mm)", err), ("测量目标缺口 (mm)", gap)
        )

    # 肘部只弯 3°，把总关节速度限制在 1 rad/s，改变阻尼。
    for damping in [0, 1, 5, 10, 20, 50, 100]:
        err, rate, _, _ = jacobian.run(0, 3, 0, 0, 60, damping, 1, 0)
        record(
            "雅可比",
            "阻尼 (mm/rad)",
            damping,
            ("跟踪误差 (mm/s)", err),
            ("限幅前速率 (rad/s)", rate),
        )


if __name__ == "__main__":
    main()
