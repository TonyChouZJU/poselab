"""手眼标定（单位 mm）。python handeye.py --help 查看参数。

默认合成图像。实拍时用 --input captures/manifest.json，文件约定见 README。
每个 G 都是同步的手腕到基座变换。只在进入手眼求解时处理方向。
"""
import argparse
import json
from pathlib import Path

import cv2 as cv
import numpy as np

K = np.array([[610., 0, 320], [0, 610., 240], [0, 0, 1.]])
GRID = (7, 5)  # 内角点列数、行数，8 × 6 个方格
PITCH = 28.
PIXELS = [0., .15, .35, .7, 1.2]
ROBOT = [(0., 0.), (.3, .05), (1., .2), (2., .5)]  # 每轴标准差 mm, deg
PROFILES = {"wide": 1., "narrow": .09, "single": 0., "slide": 0.}


def transform(R, t):
    T = np.eye(4)
    T[:3, :3] = R
    T[:3, 3] = np.ravel(t)
    return T


def pose(x, y, z, roll=0., pitch=0., yaw=0.):
    Rx, Ry, Rz = [cv.Rodrigues(axis * np.deg2rad(angle))[0]
                  for axis, angle in zip(np.eye(3), (roll, pitch, yaw))]
    return transform(Rz @ Ry @ Rx, [x, y, z])


def geometry(mode):
    if mode == "wrist":
        # X = 手腕 ← 相机，Y = 基座 ← 板
        return pose(75, -12, 35, 6, -4, 17), pose(355, 0, 16, 180)
    # X = 基座 ← 相机，Y = 手腕 ← 板
    return pose(380, -45, 650, 175, -4, 13), pose(0, 0, 58, 180)


def points(grid=GRID, pitch=PITCH):
    xy = np.mgrid[:grid[0], :grid[1]].T.reshape(-1, 2)
    return np.c_[(xy - (np.array(grid) - 1) / 2) * pitch, np.zeros(len(xy))]


def project(P, H, K, dist):
    return cv.projectPoints(P, cv.Rodrigues(H[:3, :3])[0], H[:3, 3], K, dist)[0].reshape(-1, 2)


def render(H):
    """四倍采样的棋盘图像，按像素中心对齐，随后模拟轻微离焦。"""
    rect = np.array([[-4., -3, 0], [4, -3, 0], [4, 3, 0], [-4, 3, 0]]) * PITCH
    dst = project(rect, H, K, None)
    if np.any(dst < 6) or np.any(dst > [633, 473]):
        raise ValueError("棋盘越界")
    tile = np.kron((np.indices((6, 8)).sum(0) % 2) * 210 + 22,
                   np.ones((96, 96))).astype(np.uint8)
    src = np.float32([[0, 0], [768, 0], [768, 576], [0, 576]]) - .5
    W = cv.getPerspectiveTransform(src, np.float32((dst + .5) * 4 - .5))
    img = cv.warpPerspective(tile, W, (2560, 1920), borderValue=205)
    return cv.GaussianBlur(cv.resize(img, (640, 480), interpolation=cv.INTER_AREA),
                           (5, 5), .8)


def detect(gray, grid=GRID):
    ok, corners = cv.findChessboardCorners(
        gray, grid, cv.CALIB_CB_ADAPTIVE_THRESH | cv.CALIB_CB_NORMALIZE_IMAGE)
    if not ok:
        raise ValueError("未找到完整内角点，检查遮挡、白边、内角点数和清晰度")
    # 教学基线显式取整。findChessboardCorners 返回值本身可以是小数。
    coarse = np.rint(corners).astype(np.float32)
    criteria = (cv.TERM_CRITERIA_EPS | cv.TERM_CRITERIA_MAX_ITER, 40, .001)
    sub = cv.cornerSubPix(gray, coarse.copy(), (5, 5), (-1, -1), criteria)
    return coarse.reshape(-1, 2).astype(float), sub.reshape(-1, 2).astype(float)


def pnp(P, uv, K, dist=None):
    ok, rvec, tvec = cv.solvePnP(P, uv, K, dist, flags=cv.SOLVEPNP_ITERATIVE)
    if not ok:
        raise ValueError("PnP 求解失败")
    H = transform(cv.Rodrigues(rvec)[0], tvec)
    if np.min(P @ H[2, :3] + H[2, 3]) <= 0:
        raise ValueError("发现相机后方的板点，请检查角点顺序和 PnP 多解")
    err = project(P, H, K, dist) - uv
    return H, float(np.sqrt(np.mean(np.sum(err**2, axis=1))))


def handeye(F, H):
    """F 为 OpenCV 第一组输入，H 恒为 target2cam，返回 X。"""
    if len(F) != len(H) or len(F) < 3:
        raise ValueError("至少需要三对同步样本")
    R = [m[:3, :3] for m in F]
    t = [m[:3, 3:4] for m in F]
    R_target2cam = [m[:3, :3] for m in H]
    t_target2cam = [m[:3, 3:4] for m in H]
    R_X, t_X = cv.calibrateHandEye(R, t, R_target2cam, t_target2cam,
                                   method=cv.CALIB_HAND_EYE_PARK)
    if not np.isfinite(t_X).all() or not np.isfinite(R_X).all() or abs(np.linalg.det(R_X) - 1) > 1e-3:
        raise ValueError("旋转求解退化，请增加独立旋转轴和旋转幅度")
    return transform(R_X, t_X)


def excitation(F):
    blocks = [b[:3, :3].T @ a[:3, :3] - np.eye(3)
              for j, b in enumerate(F) for a in F[:j]]
    return np.linalg.svd(np.vstack(blocks), compute_uv=False)


def error(est, truth):
    rel = np.linalg.inv(truth) @ est
    theta = np.linalg.norm(cv.Rodrigues(rel[:3, :3])[0])
    return np.linalg.norm(rel[:3, 3]), np.rad2deg(theta)


def spread(F, H, X):
    pts = np.array([(f @ X @ h)[:3, 3] for f, h in zip(F, H)])
    return np.sqrt(np.mean(np.sum((pts - pts.mean(0))**2, axis=1)))


def board_pose(i, profile):
    # 保持平移序列一致，只改变姿态分布。仿真范围使同一角点始终在左上方。
    a = .51 + 2.4 * i
    scale = PROFILES[profile]
    return pose(31*np.sin(.83*a), 24*np.cos(.61*a), 407+28*np.sin(.71*a),
                scale*17*np.cos(a), scale*18*np.sin(a),
                0 if profile == "slide" else 19*np.sin(.55*a))


def wrist(H, mode):
    X, Y = geometry(mode)
    if mode == "wrist":
        return Y @ np.linalg.inv(H) @ np.linalg.inv(X)
    return X @ H @ np.linalg.inv(Y)


def sample(i, profile):
    H = board_pose(i, profile)
    img = render(H)
    coarse, sub = detect(img)
    # 按本仿真的姿态限制统一 180° 对称棋盘的编号。实拍应核对物理标记。
    reverse = bool(sub[0, 1] > sub[-1, 1])
    if reverse:
        coarse, sub = coarse[::-1], sub[::-1]
    ideal = project(points(), H, K, None)
    if np.max(np.linalg.norm(sub - ideal, axis=1)) > 1:
        raise ValueError("角点编号不一致")
    return dict(H=H, image=img, ideal=ideal, coarse=coarse, sub=sub, reverse=reverse)


def noise(seed, i):
    rng = np.random.default_rng([seed, i])
    return rng.standard_normal((35, 2)), rng.standard_normal(6)


def perturb(G, z, level):
    mm, degrees = ROBOT[level]
    # 平移扰动在基座系，旋转扰动在手腕局部系，以旋转向量给出。
    return transform(G[:3, :3] @ cv.Rodrigues(np.deg2rad(degrees)*z[3:])[0],
                     G[:3, 3] + mm*z[:3])


def inputs(G, mode):
    return G if mode == "wrist" else [np.linalg.inv(g) for g in G]


def observed(data, mode, pixel, robot, seed, method="sub"):
    G, H, rms = [], [], []
    for i, row in enumerate(data):
        uv_noise, g_noise = noise(seed, i)
        g = wrist(row["H"], mode)
        G.append(perturb(g, g_noise, robot))
        h, e = pnp(points(), row[method] + pixel*uv_noise, K)
        H.append(h)
        rms.append(e)
    return inputs(G, mode), H, rms


def real_data(path):
    data = json.loads(path.read_text(encoding="utf-8"))
    P = points(tuple(data["grid"]), data["pitch_mm"])
    cam = np.array(data["K"], dtype=float)
    dist = np.array(data["dist"], dtype=float)
    if (cam.shape != (3, 3) or not np.isfinite(cam).all() or min(cam[0, 0], cam[1, 1]) <= 0
            or not np.allclose(cam[2], [0, 0, 1]) or dist.ndim != 1
            or dist.size not in (0, 4, 5, 8, 12, 14) or not np.isfinite(dist).all()
            or not np.isfinite(data["pitch_mm"]) or data["pitch_mm"] <= 0):
        raise ValueError("检查内参、畸变系数和格长")
    G, H, rms = [], [], []
    shape = None
    for row in data["frames"]:
        img = cv.imread(str(path.parent / row["image"]), cv.IMREAD_GRAYSCALE)
        if img is None:
            raise ValueError("无法读取 " + row["image"])
        if shape is not None and img.shape != shape:
            raise ValueError("图像分辨率不一致")
        shape = img.shape
        _, uv = detect(img, tuple(data["grid"]))
        if row.get("reverse", False):
            uv = uv[::-1].copy()
        h, e = pnp(P, uv, cam, dist)
        g = np.array(row["G"], dtype=float)
        if (g.shape != (4, 4) or not np.isfinite(g).all()
                or not np.allclose(g[3], [0, 0, 0, 1])
                or not np.allclose(g[:3,:3].T @ g[:3,:3], np.eye(3), atol=1e-5)
                or np.linalg.det(g[:3,:3]) < 0):
            raise ValueError("G 应为合法的 4×4 刚体变换")
        G.append(g)
        H.append(h)
        rms.append(e)
    return data["mode"], G, H, rms


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--mode", choices=["wrist", "fixed"], default="wrist")
    cli.add_argument("--profile", choices=PROFILES, default="wide")
    cli.add_argument("--frames", type=int, choices=range(3, 25), default=12)
    cli.add_argument("--pixel", type=float, default=.35, help="每轴像素噪声标准差")
    cli.add_argument("--robot", type=int, choices=range(len(ROBOT)), default=1)
    cli.add_argument("--seed", type=int, default=42)
    cli.add_argument("--corners", choices=["ideal", "coarse", "sub"], default="sub")
    cli.add_argument("--input", type=Path, help="实拍 manifest.json，覆盖仿真参数")
    cli.add_argument("--check", type=Path, help="实拍独立验证集 manifest.json，需与 --input 一起用")
    cli.add_argument("--save", type=Path, help="保存合成采集图像和无噪声 G")
    args = cli.parse_args()
    if args.check and not args.input:
        cli.error("--check 要和 --input 一起使用")
    if args.save and args.input:
        cli.error("--save 只导出合成图像，请勿和 --input 同时使用")
    if not args.input and (not np.isfinite(args.pixel) or args.pixel < 0 or args.seed < 0):
        cli.error("噪声标准差和随机种子应非负且有限")
    mode = args.mode
    if args.input:
        mode, G, H, rms = real_data(args.input)
        if mode not in ("wrist", "fixed") or len(G) < 3:
            cli.error("检查安装类型和样本数量")
        F = inputs(G, mode)
        s = excitation(F)
    else:
        data = [sample(i, args.profile) for i in range(args.frames)]
        G = [wrist(row["H"], mode) for row in data]
        F, H, rms = observed(data, mode, args.pixel, args.robot, args.seed, args.corners)
        # 合成实验可用无噪声指令检测退化，避免把噪声误认为额外运动。
        s = excitation(inputs(G, mode))
        if args.save:
            if args.save.exists() and any(args.save.iterdir()):
                cli.error("--save 需要空目录，以免覆盖已有数据")
            args.save.mkdir(parents=True, exist_ok=True)
            frames = []
            for i, row in enumerate(data):
                name = f"board-{i:02}.png"
                if not cv.imwrite(str(args.save / name), row["image"]):
                    raise OSError(name)
                frames.append(dict(image=name, G=G[i].tolist(), reverse=row['reverse']))
            manifest = dict(mode=mode, K=K.tolist(), dist=[0.]*5, grid=GRID,
                            pitch_mm=PITCH, frames=frames)
            (args.save / "manifest.json").write_text(json.dumps(manifest, indent=2))
    print(f"PnP RMS = {np.sqrt(np.mean(np.square(rms))):.4f} px")
    print("平移方程奇异值", s)
    if s[-1] < 1e-7:
        cli.error("运动退化，完整六自由度不可辨识。请增加非平行旋转轴。")
    X = handeye(F, H)
    print("手腕 ← 相机" if mode == "wrist" else "基座 ← 相机")
    print(np.round(X, 6))
    print(f"训练帧不变量的原点散布 RMS = {spread(F,H,X):.4f} mm")
    if args.check:
        train = json.loads(args.input.read_text(encoding="utf-8"))
        test = json.loads(args.check.read_text(encoding="utf-8"))
        for key in ("mode", "K", "dist", "grid", "pitch_mm"):
            if train[key] != test[key]:
                cli.error("两批数据的 " + key + " 必须相同")
        used = {(args.input.parent / row["image"]).resolve() for row in train["frames"]}
        if any((args.check.parent / row["image"]).resolve() in used for row in test["frames"]):
            cli.error("验证图像与训练集有重叠")
        _, hold_g, hold_h, _ = real_data(args.check)
        if len(hold_g) < 2:
            cli.error("至少需要两个独立验证姿态")
        hold = inputs(hold_g, mode)
        print(f"留出 {len(hold_g)} 帧原点散布 RMS = {spread(hold, hold_h, X):.4f} mm")
    if not args.input:
        dt, dr = error(X, geometry(mode)[0])
        print(f"真值误差 = {dt:.4f} mm, {dr:.4f} deg")
        check = [board_pose(i, "wide") for i in range(24, 30)]
        ref = inputs([wrist(h, mode) for h in check], mode)
        print(f"留出 6 帧（无噪声）原点散布 RMS = {spread(ref, check, X):.4f} mm")


if __name__ == "__main__":
    main()
