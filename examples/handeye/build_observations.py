"""用真实 OpenCV 检测结果生成离线教学数据。运行 python build_observations.py。"""
import base64
import json
from pathlib import Path
import cv2 as cv
import numpy as np
from handeye import (K, PROFILES, ROBOT, PIXELS, board_pose, noise, geometry, sample, pnp,
                     observed, handeye, error, points)

TARGET = Path(__file__).resolve().parents[2] / "src/experiments/handeye/observations.json"
METHODS = ["sub", "coarse", "ideal"]
TRIALS = 30


def flat(a, decimals=10):
    return np.round(a, decimals).ravel().tolist()


def rt(T):
    return flat(np.r_[cv.Rodrigues(T[:3, :3])[0].ravel(), T[:3, 3]])


def frame(i, row):
    # 图像按无损 WebP 编码。像素扰动在检测后注入，与图像灰度噪声有别。
    img = cv.imencode(".webp", row["image"], [cv.IMWRITE_WEBP_QUALITY, 101])[1]
    z, _ = noise(42, i)
    solutions = []
    for method in METHODS:
        for sigma in PIXELS:
            H, rms = pnp(points(), row[method]+sigma*z, K)
            solutions.append(rt(H)+[round(rms, 8)])
    return dict(img=base64.b64encode(img).decode(), H=rt(row["H"]), sub=flat(row["sub"], 6),
                coarse=flat(row["coarse"]), estimates=solutions)


def experiment(samples, mode, profile="wide", n=12, pixel=2, robot=1):
    truth = geometry(mode)[0]
    errors = []
    for seed in range(42, 42+TRIALS):
        F, H, _ = observed(samples[profile][:n], mode, PIXELS[pixel], robot, seed)
        errors.append(error(handeye(F, H), truth))
    return dict(profile=profile, n=n, pixel=pixel, robot=robot,
                stats=flat(np.percentile(errors, [50, 90], axis=0), 5))


def dataset(mode, samples):
    X, Y = geometry(mode)
    F, H, _ = observed(samples["wide"][:12], mode, .35, 1, 42)
    def run(**params):
        return experiment(samples, mode, **params)
    return dict(X=rt(X), Y=rt(Y), reference=rt(handeye(F, H)),
                count=[run(n=n) for n in [4, 6, 8, 12, 16, 20, 24]],
                pose=[run(profile="wide"), run(profile="narrow")],
                pixel=[run(pixel=i) for i in range(len(PIXELS))],
                robot=[run(robot=i) for i in range(len(ROBOT))])


if __name__ == "__main__":
    cv.setNumThreads(1)
    samples = {p: [sample(i, p) for i in range(24)] for p in PROFILES}
    series = {p: [frame(i, row) for i, row in enumerate(frames)] for p, frames in samples.items()}
    for profile, frames in series.items():
        pictures = [row.pop("img") for row in frames]
        TARGET.with_name(profile + ".json").write_text(json.dumps(pictures)+"\n", encoding="utf-8")
    data = dict(version=cv.__version__, K=K.tolist(), pixels=PIXELS, robot=ROBOT, trials=TRIALS,
                held=[rt(board_pose(i, "wide")) for i in range(24, 30)],
                noise=[flat(np.r_[z.ravel(), g], 7) for z, g in [noise(42, i) for i in range(24)]],
                profiles=series)
    for mode in ("wrist", "fixed"):
        data[mode] = dataset(mode, samples)
        for factor in ("count", "pose", "pixel", "robot"):
            print(mode, factor, [row["stats"][:2] for row in data[mode][factor]])
    TARGET.write_text(json.dumps(data, separators=(",", ":"), allow_nan=False)+"\n",encoding="utf-8")
