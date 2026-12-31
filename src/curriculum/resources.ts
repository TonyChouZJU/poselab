import type { Id } from './index'
const sources = {
  descent: [
    'PyTorch · 参数优化与梯度',
    'https://docs.pytorch.org/tutorials/beginner/basics/optimization_tutorial.html',
  ],
  identify: ['MIT · 系统辨识', 'https://underactuated.mit.edu/sysid.html'],
  attn: ['Attention Is All You Need · 第 3 节', 'https://arxiv.org/abs/1706.03762'],
  attnCode: [
    'PyTorch · 缩放点积注意力',
    'https://docs.pytorch.org/docs/stable/generated/torch.nn.functional.scaled_dot_product_attention.html',
  ],
  precision: [
    'scikit-learn · 查准率与查全率',
    'https://scikit-learn.org/stable/auto_examples/model_selection/plot_precision_recall.html',
  ],
  qtable: [
    'Gymnasium · 表格 Q-learning',
    'https://gymnasium.farama.org/tutorials/training_agents/frozenlake_q_learning/',
  ],

  mr: ['Modern Robotics · 机器人学课程', 'https://modernrobotics.northwestern.edu/nu-gm-book-resource/'],
  transforms: [
    'Modern Robotics · 齐次变换',
    'https://modernrobotics.northwestern.edu/nu-gm-book-resource/3-3-1-homogeneous-transformation-matrices/',
  ],
  core: [
    'Modern Robotics · Python 实现',
    'https://github.com/NxRLab/ModernRobotics/blob/master/packages/Python/modern_robotics/core.py',
  ],
  book: ['Robotics Book · 从感知到决策', 'https://www.roboticsbook.org/intro.html'],
  control: [
    'Python Control · 控制系统示例',
    'https://python-control.readthedocs.io/en/latest/examples.html',
  ],
  pend: ['MIT Underactuated Robotics · 动力学', 'https://underactuated.mit.edu/pend.html'],
  pose: ['MIT Manipulation · 三维位姿', 'https://manipulation.mit.edu/pose.html'],
  opencv: ['OpenCV · 相机模型与手眼标定', 'https://docs.opencv.org/4.x/d9/d0c/group__calib3d.html'],
  filter: [
    'Kalman and Bayesian Filters in Python',
    'https://github.com/rlabbe/Kalman-and-Bayesian-Filters-in-Python',
  ],
  python: ['PythonRobotics · 估计与路径规划', 'https://github.com/AtsushiSakai/PythonRobotics'],
  force: ['MIT Manipulation · 力控制', 'https://manipulation.mit.edu/force.html'],
  vulcan: [
    'Amazon Vulcan · 仓储触觉案例',
    'https://www.amazon.science/blog/how-amazons-vulcan-robots-use-touch-to-plan-and-execute-motions',
  ],
  clutter: ['MIT Manipulation · 杂乱环境抓取', 'https://manipulation.mit.edu/clutter.html'],
  grasp: ['GraspNet · 抓取检测与评测', 'https://graspnet.net/'],
  path: [
    'Red Blob Games · A* 图解',
    'https://www.redblobgames.com/pathfinding/a-star/introduction.html',
  ],
  trajectory: ['MIT Manipulation · 轨迹规划', 'https://manipulation.mit.edu/trajectories.html'],
  bc: ['MIT · 模仿学习', 'https://underactuated.mit.edu/imitation.html'],
  dagger: ['DAgger · 原始论文', 'https://proceedings.mlr.press/v15/ross11a.html'],
  rl: ['Berkeley CS285 · 强化学习课程', 'https://rail.eecs.berkeley.edu/deeprlcourse/'],
  gym: ['Gymnasium · 环境接口', 'https://github.com/Farama-Foundation/Gymnasium'],
  dp: ['Diffusion Policy · 论文与实现', 'https://diffusion-policy.cs.columbia.edu/'],
  dpcode: ['Diffusion Policy · 策略代码', 'https://github.com/real-stanford/diffusion_policy'],
  wm: ['DINO-WM · 视觉世界模型', 'https://dino-wm.github.io/'],
  planner: ['DINO-WM · 规划器源码', 'https://github.com/gaoyuezhou/dino_wm/blob/main/plan.py'],
  vla: ['OpenVLA · 模型与论文', 'https://openvla.github.io/'],
  token: [
    'OpenVLA · 动作分词器',
    'https://github.com/openvla/openvla/blob/main/prismatic/vla/action_tokenizer.py',
  ],
  act: ['ACT · 动作块与双臂操作', 'https://tonyzhaozh.github.io/aloha/'],
  rt: ['Physical Intelligence · 实时动作块', 'https://www.pi.website/research/real_time_chunking'],
  agent: ['SayCan · 技能选择', 'https://say-can.github.io/'],
  feedback: ['Inner Monologue · 环境反馈', 'https://innermonologue.github.io/'],
  benchmark: ['LIBERO · 操作评测代码', 'https://github.com/Lifelong-Robot-Learning/LIBERO'],
  robin: [
    'Amazon Robin · 线上拣选评测',
    'https://www.amazon.science/publications/large-scale-package-manipulation-via-learned-metrics-of-pick-success',
  ],
  pickit: [
    'Pickit · 放置补偿接口示例',
    'https://docs.pickit3d.com/en/latest/documentation/picking/smart-place-examples.html',
  ],
}
type Source = keyof typeof sources
const reading: Record<Id, [Source, Source]> = {
  gradient: ['descent', 'bc'],
  shift: ['dagger', 'bc'],
  identify: ['identify', 'wm'],
  attention: ['attn', 'attnCode'],
  skills: ['agent', 'feedback'],
  threshold: ['precision', 'robin'],
  feedback: ['book', 'control'],
  rotation: ['mr', 'core'],
  transform: ['transforms', 'core'],
  workspace: ['mr', 'python'],
  fk: ['mr', 'core'],
  ik: ['mr', 'core'],
  jacobian: ['mr', 'core'],
  camera: ['opencv', 'pose'],
  calibration: ['opencv', 'core'],
  depth: ['pose', 'opencv'],
  pose: ['pose', 'opencv'],
  filter: ['filter', 'python'],
  timing: ['filter', 'rt'],
  dynamics: ['pend', 'control'],
  control: ['control', 'pend'],
  contact: ['force', 'vulcan'],
  grasp: ['clutter', 'grasp'],
  constraints: ['clutter', 'trajectory'],
  astar: ['path', 'python'],
  trajectory: ['trajectory', 'core'],
  cloning: ['bc', 'dagger'],
  reinforcement: ['qtable', 'rl'],
  diffusion: ['dp', 'dpcode'],
  world: ['wm', 'planner'],
  vla: ['vla', 'token'],
  chunks: ['act', 'rt'],
  agent: ['agent', 'feedback'],
  evaluation: ['robin', 'benchmark'],
  placement: ['pickit', 'robin'],
}
export const resources = (id: Id) => reading[id].map((key) => sources[key])

export const upstream: Partial<Record<Id, [string, string]>> = {
  diffusion: [
    'Diffusion Policy · conditional_sample',
    'https://github.com/real-stanford/diffusion_policy/blob/master/diffusion_policy/policy/diffusion_unet_lowdim_policy.py',
  ],
  vla: [
    'OpenVLA · ActionTokenizer',
    'https://github.com/openvla/openvla/blob/main/prismatic/vla/action_tokenizer.py',
  ],
  chunks: ['ACT · eval_bc', 'https://github.com/tonyzhaozh/act/blob/main/imitate_episodes.py'],
  identify: ['DINO-WM · planning_main', 'https://github.com/gaoyuezhou/dino_wm/blob/main/plan.py'],
  world: ['DINO-WM · planning_main', 'https://github.com/gaoyuezhou/dino_wm/blob/main/plan.py'],
  reinforcement: [
    'Stable-Baselines3 · DQN.train',
    'https://github.com/DLR-RM/stable-baselines3/blob/master/stable_baselines3/dqn/dqn.py',
  ],
  shift: [
    'imitation · DAggerTrainer',
    'https://github.com/HumanCompatibleAI/imitation/blob/master/src/imitation/algorithms/dagger.py',
  ],
  gradient: [
    'imitation · BC.train',
    'https://github.com/HumanCompatibleAI/imitation/blob/master/src/imitation/algorithms/bc.py',
  ],
  cloning: [
    'imitation · BC.train',
    'https://github.com/HumanCompatibleAI/imitation/blob/master/src/imitation/algorithms/bc.py',
  ],
  agent: [
    'LIBERO · evaluate_one_task_success',
    'https://github.com/Lifelong-Robot-Learning/LIBERO/blob/master/libero/lifelong/metric.py',
  ],
  evaluation: [
    'LIBERO · evaluate_one_task_success',
    'https://github.com/Lifelong-Robot-Learning/LIBERO/blob/master/libero/lifelong/metric.py',
  ],
  placement: [
    'LIBERO · evaluate_one_task_success',
    'https://github.com/Lifelong-Robot-Learning/LIBERO/blob/master/libero/lifelong/metric.py',
  ],
  skills: [
    'SayCan · 桌面演示项目',
    'https://github.com/google-research/google-research/tree/master/saycan',
  ],
  threshold: [
    'scikit-learn · precision_recall_curve',
    'https://github.com/scikit-learn/scikit-learn/blob/main/sklearn/metrics/_ranking.py',
  ],
  rotation: [
    'Modern Robotics · core.py',
    'https://github.com/NxRLab/ModernRobotics/blob/master/packages/Python/modern_robotics/core.py',
  ],
  transform: [
    'Modern Robotics · core.py',
    'https://github.com/NxRLab/ModernRobotics/blob/master/packages/Python/modern_robotics/core.py',
  ],
  workspace: [
    'Modern Robotics · core.py',
    'https://github.com/NxRLab/ModernRobotics/blob/master/packages/Python/modern_robotics/core.py',
  ],
  fk: [
    'Modern Robotics · core.py',
    'https://github.com/NxRLab/ModernRobotics/blob/master/packages/Python/modern_robotics/core.py',
  ],
  ik: [
    'Modern Robotics · core.py',
    'https://github.com/NxRLab/ModernRobotics/blob/master/packages/Python/modern_robotics/core.py',
  ],
  jacobian: [
    'Modern Robotics · core.py',
    'https://github.com/NxRLab/ModernRobotics/blob/master/packages/Python/modern_robotics/core.py',
  ],
  pose: [
    'Modern Robotics · core.py',
    'https://github.com/NxRLab/ModernRobotics/blob/master/packages/Python/modern_robotics/core.py',
  ],
  trajectory: [
    'Modern Robotics · core.py',
    'https://github.com/NxRLab/ModernRobotics/blob/master/packages/Python/modern_robotics/core.py',
  ],
  astar: [
    'PythonRobotics · AStarPlanner',
    'https://github.com/AtsushiSakai/PythonRobotics/blob/master/PathPlanning/AStar/a_star.py',
  ],
  calibration: [
    'OpenCV · calibrateHandEye',
    'https://github.com/opencv/opencv/blob/4.x/modules/calib3d/src/calibration_handeye.cpp',
  ],
}
