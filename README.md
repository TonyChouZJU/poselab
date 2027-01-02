# Embodied Lab · 具身机器人学习系统

[打开课程](https://tonychouzju.github.io/embodied-lab/) · [入门导读](https://tonychouzju.github.io/embodied-lab/#intro) · [数学速查](https://tonychouzju.github.io/embodied-lab/#notation) · [学习资料](https://tonychouzju.github.io/embodied-lab/#resources) · [综合实验](https://tonychouzju.github.io/embodied-lab/#placement)

这套中文课程用 35 个交互实验讲解机器人如何观测、决策、执行与验证结果。先写下预测，改变一个参数，再用公式和曲线解释差异。页面在浏览器内完成交互计算，手眼标定的图像观测与统计结果由 OpenCV 预先生成，无需登录、后端、硬件或 API 密钥。

## 第一次接触机器人

打开[入门导读](https://tonychouzju.github.io/embodied-lab/#intro)，让夹爪抓传送带上的盒子。相机拍照时盒子在 100 mm 处，输送带每秒移动 800 mm，夹爪再过 80 ms 才落下。比较瞄准原位置和提前瞄准时的误差，再从感知、定位、决策、运动和反馈五个环节进入相关课程。

每节从一个具体问题进入实验，切换 A/B 可载入两组参数。「原理推导」介绍必要的物理假设、符号、单位和中间步骤。「应用案例」解释数值变化并给出可自行思考的问题。「代码解读」提供可下载的 Python 示例、对应输出、页面模型和延伸资料。基础算例按固定数值复算关键步骤。前两个模块还支持在 Python 中复现当前参数。网页中的实验使用 TypeScript 实现。

## 本体与运动学的七组对照实验

每节课用八步推导解释实验中的量，配有联动图解和「本节符号」。在「影响因素」中选一个工况，点击「固定当前读数」。修改一个参数，再选读数卡片切换纵轴。每次扫描横轴时，其余参数保持不变。页首控制量与此处联动，附加条件只用于下方的对照计算。

| 课程与实验入口 | 可以验证的问题 |
| --- | --- |
| [本体与反馈闭环](https://tonychouzju.github.io/embodied-lab/#feedback/factors) | 延迟 8 步后，为什么提高增益会增加超调？ |
| [坐标系与旋转](https://tonychouzju.github.io/embodied-lab/#rotation/factors) | 在哪些姿态下，两个欧拉角一起变，箱子却几乎不动？ |
| [刚体变换](https://tonychouzju.github.io/embodied-lab/#transform/factors) | 相机偏转相同的角度，近处和远处的落点误差有何不同？ |
| [构型与工作空间](https://tonychouzju.github.io/embodied-lab/#workspace/factors) | 工件中心可达时，圆盘边缘也一定可达吗？ |
| [正运动学](https://tonychouzju.github.io/embodied-lab/#fk/factors) | 同为 1° 的零偏，工具偏心如何改变末轴对位置的影响？ |
| [逆运动学](https://tonychouzju.github.io/embodied-lab/#ik/factors) | 如何分开测量偏差、不可达缺口、指令取整和杆长误差？ |
| [雅可比与奇异性](https://tonychouzju.github.io/embodied-lab/#jacobian/factors) | 加入阻尼与零空间运动后，速度预算够用吗？ |

例如，在[正运动学推导](https://tonychouzju.github.io/embodied-lab/#fk/theory)中读出垂直力臂，再切换「末轴同心」和「末轴偏心」，最后从[代码解读](https://tonychouzju.github.io/embodied-lab/#fk/python)下载脚本并复制当前命令。插入笔记时也会记录参数、读数和复算命令。[Python 实验说明](examples/foundations/README.md)给出命令行参数、单位、误差定义和批量比较方法。

## 手眼标定与 OpenCV

在[采集工位](https://tonychouzju.github.io/embodied-lab/#calibration)切换眼在手上和眼在手外。回放三维采集轨迹，点选棋盘的 35 个内角点，检查 PnP 重投影残差，再核对手腕位姿、OpenCV 的两组输入和最终的 4 × 4 矩阵。眼在手上求相机到手腕，眼在手外求相机到基座。

- [九步推导](https://tonychouzju.github.io/embodied-lab/#calibration/theory)从亚像素角点的局部最小二乘、平面单应性和 PnP 推到 AX = XB、Park 旋转配准与平移方程的秩。
- [精度分析](https://tonychouzju.github.io/embodied-lab/#calibration/accuracy)用 30 个随机种子分别改变姿态、帧数、角点噪声与手腕噪声。点击图表可载入第一轮的参数。模拟数据有真值，真实数据需另采独立验证姿态。
- [代码解读](https://tonychouzju.github.io/embodied-lab/#calibration/opencv)给出当前参数的命令，可下载 Python 脚本。[采集格式和使用示例](examples/handeye/README.md)说明如何换成自己的图片、内参与同步位姿，并检查独立验证集。

## 在推导旁做实验

19 节课的 21 幅二维图解与相应实验共享参数。图解中的滑杆可以直接修改算例，修改时自动暂停播放。视角用于看清空间关系，二维图用于拆开单个数学步骤。

- [手眼标定](https://tonychouzju.github.io/embodied-lab/#calibration)的「应用案例」保留独立的眼在手上双帧实验。先对照采集 i 与 j 的棋盘投影，进入双帧重建比较同一板心，再到手腕 j 系中核对两条链给出的相机 i 位姿。展开「逐步比较两条变换链」可查看末端、观测、重建板、相对运动、方程两侧与残差矩阵。推导中的路径图说明左右乘顺序，弦长图解释为何 10 mm 安装偏差可引入 11.18 mm 平移残差。
- [VLA 与 WAM 部署](https://tonychouzju.github.io/embodied-lab/#calibration/interfaces)中，对照 OpenVLA、DreamZero 的推理接口和两种几何定位流程。图像直接生成执行动作时可能无需显式输入手眼矩阵。从相机点云生成基座系抓取位姿时仍需可靠的坐标变换。
- 在[逆运动学](https://tonychouzju.github.io/embodied-lab/#ik)中切换三角形的两组解，在[梯度下降](https://tonychouzju.github.io/embodied-lab/#gradient)中看切线和单步更新，在[验证阈值](https://tonychouzju.github.io/embodied-lab/#threshold)中切换混淆矩阵高亮区域，追踪精确率和召回率的分母。

## 从一个问题开始

- **为什么抓得住却放不准？** 在[包裹入位](https://tonychouzju.github.io/embodied-lab/#placement)中，50 mm 宽的包裹进入 94 mm 宽的目标区，横向容差为 22 mm。先测 26 mm 的偏心，再做等量补偿。把偏差改成 −26 mm，检查同一修正量为何导致更大的误差。
- **哪个关节改变了工具方向？** 打开[正运动学](https://tonychouzju.github.io/embodied-lab/#fk)，改变 J6 后对照齐次矩阵的前三列和最后一列。展开「分解关节变换」，依次核对 J1 至 J6 的局部矩阵和累积矩阵。
- **模型预测更远就更好吗？** 进入[世界模型与滚动规划](https://tonychouzju.github.io/embodied-lab/#world)，让两个保持率相等，随后引入模型偏差，分别比较 1 步和 15 步预测下的末次偏差与平均绝对误差。

## 8 个模块

| 编号 | 模块与实验入口 | 需要回答的问题 |
| --- | --- | --- |
| 01 | [本体与空间数学](https://tonychouzju.github.io/embodied-lab/#feedback) · 反馈闭环、坐标系与旋转、SO(3) 与 SE(3) | 如何用旋转矩阵、欧拉角、四元数与齐次变换描述同一个物体？ |
| 02 | [机器人运动学](https://tonychouzju.github.io/embodied-lab/#workspace) · 构型与工作空间、FK、IK、雅可比 | 关节与自由度怎样影响可达性、奇异性和冗余？ |
| 03 | [视觉与状态估计](https://tonychouzju.github.io/embodied-lab/#camera) · 内外参、手眼标定、RGB-D 点云、6D Pose、滤波、时间同步 | 抓点偏移来自几何、噪声还是延迟？ |
| 04 | [动力学与控制](https://tonychouzju.github.io/embodied-lab/#dynamics) · 负载、PD 控制、接触力 | 为何换了负载会振荡或滑落？ |
| 05 | [抓取与运动规划](https://tonychouzju.github.io/embodied-lab/#grasp) · 抓取候选与评分、遮挡和碰撞、A*、轨迹时间缩放 | 如何筛选可执行的姿态，并找到满足速度约束的路径与时间？ |
| 06 | [数据与策略学习](https://tonychouzju.github.io/embodied-lab/#gradient) · 梯度下降、行为克隆、分布偏移、Q-learning、生成式动作策略 | 从示教学到的动作为什么难以恢复偏差？ |
| 07 | [世界模型与 VLA](https://tonychouzju.github.io/embodied-lab/#identify) · 系统辨识、滚动规划、视觉与语言对齐、动作编码、动作块 | 模型误差、动作尺度和推理延迟会怎样影响执行？ |
| 08 | [具身决策与评测](https://tonychouzju.github.io/embodied-lab/#skills) · 技能选择、Agent 失败恢复、验证阈值、成功率区间与吞吐量、包裹入位 | 如何验证任务真正完成，并定位失败环节？ |

## 操作与记录

- 左键旋转、右键平移、滚轮缩放。触屏可单指旋转、双指缩放或平移。支持视角复位、全屏、网格和标注开关。
- 可以拖动滑杆或直接编辑数值。点击曲线图例可切换显示，移动指针或聚焦曲线后按左右键可逐点读数。A* 实验中点击地图可改变墙的位置。
- 按 `/` 搜索课程，按左右方向键切换课程，按 `N` 写笔记，按 `?` 查看帮助。笔记可以插入当前参数与计算结果，在「我的笔记」中导出 Markdown。
- 笔记保存在当前浏览器的本地存储中，沿用旧版笔记的存储键。在线版与离线版不自动同步。

## 运行

建议使用 Node.js 22.12+ 或 Node.js 24、npm 和支持 WebGL 2 的现代浏览器。

```sh
npm ci
npm run dev
```

打开 Vite 输出的地址。开发模式默认从 5173 端口开始。生成静态站点和离线文件时分别运行以下命令。

```sh
npm run build
npm run build:offline
```

- `dist/` 是普通静态站点，可用 `npm run preview` 检查。资源使用相对路径。
- `offline/index.html` 将脚本、样式、图标和字体内联，支持单文件分发。允许本地文件的浏览器可直接打开。如果设备限制本地文件，可在项目目录用 `python3 -m http.server 8088 --directory offline` 提供本地访问。离线版的课程、图形、字体和计算均可在断网时使用，外部阅读链接需联网。

## 约定与适用范围

使用右手系与列向量。角度控件以度为单位，三角函数按弧度计算。三维场景以毫米为长度单位，图像使用像素。其他实验的单位见参数和坐标轴。矩阵按行排版，计算使用双精度数值，显示时四舍五入。

- 六轴正运动学是理想串联链，依次绕局部 Z、Y、Y、Z、Y、Z 轴旋转，各自沿旋转后的局部 Z 轴平移。模型不含关节间的自碰撞或动力学。
- 工作空间与逆运动学采用平面 2R 模型。不可达时绘制最近构型及误差。雅可比实验采用平面 3R 的二维位置任务。
- 针孔相机不含畸变，图像已配准，RGB-D 采用合成场景。手眼标定的多帧实验覆盖两种安装方式。OpenCV 离线生成角点、各噪声档的 PnP 位姿和重复试验统计。浏览器对所选数据实时求解六自由度刚体变换。机器人连杆为示意，未建模运动学限位或碰撞。双帧实验仅检验给定估计的闭合残差。
- 抓取评分为平面点接触下的启发式指标，障碍物与夹具使用圆形包络。真实机械臂执行前仍需全链路碰撞检测、标定和控制验证。
- PD 实验使用 2 ms 半隐式欧拉积分，曲线每 10 ms 采样。摩擦实验假设对称双指、刚体和库仑静摩擦。A* 使用四邻域、单位代价与方形足迹。
- 行为克隆使用一维正则回归，强化学习使用表格 Q-learning。扩散、世界模型、VLA 分别演示双峰分布得分、标量滚动规划和单轴量化接口。浏览器不加载大模型权重。案例数据为教学模拟，不能据此推断实机性能。

## 目录与扩展

| 路径 | 职责 |
| --- | --- |
| `src/app/` | 应用入口、片段路由、搜索、课程总览、导读、资料与笔记 |
| `src/curriculum/` | 课程定义、章节顺序、问题、符号表、推导、案例、Python 示例与参考资源 |
| `src/experiments/` | 数值模型、信号与栅格、公式和读数 |
| `src/three/` | 三维几何、机械臂、场景与相机控制 |
| `src/components/` | 模块插图、三维视口、图表、参数控件与学习面板 |
| `src/components/diagrams/` | 推导中按章节与步骤索引的交互图解和共享实验控件 |
| `src/styles/` | 课程总览、实验工作台与响应式样式 |
| `examples/foundations/` | 前两模块的独立 Python 脚本，与网页实验逐项核对 |
| `tests/` | 数值与课程验证、离线浏览器回归测试 |

增加曲线实验时，在 `src/experiments/` 对应文件中实现 `Run`，在 `src/curriculum/` 中按 `Lesson` 定义同名课程。把标识加入 `index.ts` 的顺序表，在 `guides/` 补齐符号、推导、两组案例参数与 Python 示例，在 `resources.ts` 中登记参考资料。三维课程由 `spatial.ts` 定义，还需在 `three/`、`experiments/readouts.ts` 实现图形与实时读数。保留已发布的课程标识，以维护书签与个人笔记。

## 验证与发布

```sh
npm test
npm run test:ui
```

35 个基础算例、7 个参数化实验脚本与 npm 单元测试需要 Python 3.8 或更新版本。额外的 [OpenCV 标定脚本和独立测试](examples/handeye/README.md)使用 Python 3.12，依赖见该目录的 requirements.txt。单元测试会运行每节的 Python 示例、核对参考输出，并覆盖课程完整性、KaTeX、变换约定、运动学、投影与标定、控制、规划、策略学习和误差边界。浏览器测试使用断网的 Playwright 上下文加载单份 HTML，逐节检查公式、案例切换、思考题、矩阵括号、笔记导出与窄屏布局。默认浏览器路径为 `/usr/bin/chromium`，也可设置环境变量 `CHROMIUM_PATH`。

`main` 保存源码。GitHub Pages 从 `gh-pages` 分支的根目录提供静态站点。更新时在测试通过后运行 `npm run build`，将 `dist/` 的内容同步到发布分支根目录，保留 `.nojekyll`，提交并推送发布分支。只推送 `main` 不会更新网页。
