"""带测量延迟的位置闭环。每步 0.05 秒，命令行参数按 run 的顺序。"""

import sys
from math import cos, log, pi, sqrt


def samples():
    """固定种子。Box–Muller 变换把独立均匀数变成标准正态样本。"""
    state = 42

    def uniform():
        nonlocal state
        state = state * 16807 % 2147483647
        return state / 2147483647

    for _ in range(32):
        yield [sqrt(-2 * log(uniform())) * cos(2 * pi * uniform()) for _ in range(100)]


def run(gain, limit, bias, drift, delay, sigma):
    """增益 s⁻¹、限速 cm/s、偏置 cm、漂移 cm/s、延迟步数、噪声标准差 cm。"""
    if int(delay) != delay or delay < 0 or sigma < 0 or limit <= 0:
        raise ValueError("检查采样步数、噪声和限速")
    squared = peak = final = saturated = 0
    for z in samples():
        x = [0.0]
        for k in range(100):
            i = max(0, k - int(delay))
            measurement = x[i] + bias + sigma * z[i]
            raw = gain * (100 - measurement)
            saturated += abs(raw) > limit
            speed = max(-limit, min(limit, raw))
            disturb = drift if k >= 20 else 0
            x.append(x[-1] + 0.05 * (speed + disturb))
        squared += sum((100 - pos) ** 2 for pos in x[-20:])
        peak += max(0, max(x) - 100)
        final += abs(100 - x[-1])
    return sqrt(squared / (32 * 20)), final / 32, peak / 32, saturated / 32


if __name__ == "__main__":
    defaults = [2, 60, 4, 4, 0, 1]
    args = [float(x) for x in sys.argv[1:]] or defaults
    if len(args) != len(defaults):
        raise SystemExit("请按 run 的顺序输入全部参数，或不传参数使用默认值")
    names = ["末秒 RMSE (cm)", "终点绝对误差 (cm)", "最大超调均值 (cm)", "限速占比 (%)"]
    for key, value in zip(names, run(*args)):
        print(f"{key} = {value:.6f}")
