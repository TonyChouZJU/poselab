# 从角点到手眼外参

[交互工位](https://tonychouzju.github.io/embodied-lab/#calibration) · [公式推导](https://tonychouzju.github.io/embodied-lab/#calibration/theory) · [精度对照](https://tonychouzju.github.io/embodied-lab/#calibration/accuracy) · [代码解读](https://tonychouzju.github.io/embodied-lab/#calibration/opencv)

## 先跑通一个可核对的例子

在本目录使用 Python 3.12。建议使用独立虚拟环境。下方为 macOS / Linux 命令，Windows PowerShell 激活命令为 `.venv\Scripts\Activate.ps1`。

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python handeye.py --mode wrist
python handeye.py --mode fixed
python -m unittest -v
```

脚本合成棋盘图像，不会连接或驱动硬件。默认 12 帧、多轴运动、随机种子 42。眼在手上的参考读数约 0.472 px、2.038 mm、0.200°。眼在手外约 0.472 px、1.917 mm、0.196°。两组用相同的板到相机位姿，机器人位姿按安装关系分别生成。结果反映这次合成实验，不能比较两种安装在实际设备上的精度优劣。

## 确认输入输出方向

点为列向量，用 `目标 ← 来源` 表示坐标转换。每张照片对应一份同步的 `G = 基座 ← 手腕`。棋盘点按行排列，以板心为原点，向右为 x，向下为 y。相机坐标采用 OpenCV 约定，z 向前。

| 安装 | 固定关系 | 传给 calibrateHandEye 的第一组 F | 第二组 H | 输出 X | 检验 F X H |
| --- | --- | --- | --- | --- | --- |
| wrist 眼在手上 | 相机刚接手腕、棋盘固定在工作台 | G | 相机 ← 板 | 手腕 ← 相机 | 基座 ← 板 |
| fixed 眼在手外 | 相机固定在工位、棋盘刚接手腕 | G 的齐次逆 | 相机 ← 板 | 基座 ← 相机 | 手腕 ← 板 |

1. `detect` 对灰度图调用 `findChessboardCorners`，再对刻意取整的基线执行 `cornerSubPix`。实际项目可以直接精修初检的浮点坐标。
2. `pnp` 用已知物理点、对应像素、内参和畸变系数求 `rvec, tvec`。用 `Rodrigues` 转换旋转，再用 `projectPoints` 核对重投影。平移的长度单位由格长决定。
3. `inputs` 在 fixed 模式只把 G 取逆。用任意 i、j 两帧消去共同的 Y，可得 `inv(Fj) Fi X = X Hj inv(Hi)`。
4. `handeye` 调用 `CALIB_HAND_EYE_PARK`。先对齐相对旋转的轴角向量，再堆叠平移方程求最小二乘解。输出 X 的前三列为旋转，最后一列上三项为平移，单位 mm。
5. 把相机点转成基座点时，wrist 用当前的 `G @ X @ p_c`，fixed 用 `X @ p_c`。这里 `p_c` 末项为 1。若需转换整个抓取姿态，可把点换成相机系下的齐次抓取变换。

## 依次改变一个条件

```bash
python handeye.py --corners ideal --pixel 0 --robot 0
python handeye.py --corners coarse --pixel 0 --robot 0
python handeye.py --corners sub --pixel 0 --robot 0
python handeye.py --profile narrow
python handeye.py --frames 24
python handeye.py --pixel 1.2
python handeye.py --robot 3
python handeye.py --profile single
python handeye.py --profile slide
```

最后两条预期报告运动退化并以非零状态退出。只平移时所有旋转差为零，只绕一根轴旋转时无法确定沿该轴的安装平移。合成数据使用无噪声运动检查秩，读取实测数据时使用输入的运动。数字上满秩仍可能病态，应检查最小奇异值、噪声水平及独立验证结果。

- `--frames` 取 3 至 24，保留同一轨迹前 N 帧。三帧只是最低数量，还要有足够大的绕非平行轴的转动。
- `--pixel` 是检测完成后 u、v 每轴独立高斯扰动的标准差，单位 px。零表示不额外扰动，真实渲染与检测仍有误差。ideal 直接采用真值投影，仅作仿真对照。
- `--robot` 取 0 / 1 / 2 / 3，分别代表每轴标准差 0 mm 与 0°、0.3 mm 与 0.05°、1 mm 与 0.2°、2 mm 与 0.5°。平移在基座系相加，小旋转向量在手腕系右乘。
- 页面单轮对应 `--seed 42`。统计图对每档用 42 至 71 共 30 个种子，保持其他变量不变，汇报真值误差的中位数和第 90 百分位。位姿、内参、光照和检测算法固定，未模拟时间偏移、弹性形变或相机内参漂移。

## 换成自己的采集文件

先生成一份可直接读取的模板。目录须为空或尚未创建。导出原始合成图像和理想手腕位姿，重新读取时会运行检测和 PnP，不叠加仿真的测量噪声。

```bash
python handeye.py --mode fixed --frames 12 --pixel 0 --robot 0 --save demo
python handeye.py --input demo/manifest.json
```

下面是格式示意，只展示一条记录。求解时至少需要三条不同位姿的完整记录。

```json
{
  "mode": "fixed",
  "grid": [7, 5],
  "pitch_mm": 28,
  "K": [[610,0,320],[0,610,240],[0,0,1]],
  "dist": [0,0,0,0,0],
  "frames": [
    {
      "image": "board-00.png",
      "G": [[1,0,0,400],[0,1,0,50],[0,0,1,160],[0,0,0,1]],
      "reverse": false
    }
  ]
}
```

- `grid` 是内角点列数和行数。8 × 6 方格产生 7 × 5 内角点。量取相邻角点间距并填入 `pitch_mm`。
- `image` 相对于清单目录。使用对应图像分辨率和对焦状态的 K。普通针孔模型的五参数 `dist` 顺序为 k₁、k₂、p₁、p₂、k₃。已去畸变图像应传新 K 和零畸变。鱼眼图像要先用相应模型校正。
- 实物标记棋盘的一角并逐帧核对。若一帧检测顺序与统一编号相差 180°，为该帧设 `reverse: true`。对称板仅看重投影无法检查这一错误。若角点漏检，修正或移除整条配对记录。
- 每帧的 G 都是曝光时刻的手腕到基座，四行四列，平移单位 mm。请统一法兰或工具中心点定义。若机器人报告基座到手腕，先转换为 G。不要提前按 fixed 模式再反转一次。
- 采集前锁紧支架，核对内参和单位。每次静止后同步拍照与读取位姿，让棋盘在视场内覆盖不同位置、距离和倾角。保留一批独立姿态用于验证。

```bash
python handeye.py --input train/manifest.json --check check/manifest.json
```

两份清单的安装模式、相机参数、棋盘参数必须一致。验证集至少两帧，程序检查文件路径重叠。用留出帧的 `F X H` 平移列相对均值的 RMS 衡量板心散布。仿真默认另用 6 个未加噪声的真值姿态。文件模式下实际验证帧自身也有误差。小散布无法排除共同系统偏差，仍需检查姿态散布与独立已知点的落点偏差。

**下载包示例**　附带 `sample/train.json` 和 `sample/check.json` 时，可直接运行 `python handeye.py --input sample/train.json --check sample/check.json`。这组眼在手外数据使用 12 帧求解和另外 6 帧验证，板心验证散布约 0.018 mm。

## 在仓库内重新生成网页数据

在仓库的 `examples/handeye/` 下运行 `python build_observations.py`。它将重新生成 `src/experiments/handeye/` 下的图像序列、35 个观测点、分档 PnP 结果、OpenCV 对照矩阵和重复试验统计。前端用 TypeScript 实时组装相对运动并通过 SVD 解算外参。无网络环境也能打开单文件网页进行实验。运行 Python 需要预先安装依赖。

[OpenCV 角点精修](https://docs.opencv.org/4.x/dd/d1a/group__imgproc__feature.html) · [PnP](https://docs.opencv.org/4.x/d5/d1f/calib3d_solvePnP.html) · [calibrateHandEye](https://docs.opencv.org/4.x/d9/d0c/group__calib3d.html) · [OpenCV 源码](https://github.com/opencv/opencv/blob/4.x/modules/calib3d/src/calibration_handeye.cpp) · [Park 与 Martin 论文](https://doi.org/10.1109/70.326576)
