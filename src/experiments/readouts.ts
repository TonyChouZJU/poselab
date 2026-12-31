import { experiments, isExperiment } from './index'
import { Vector3 } from 'three'
import type { Id } from '../curriculum'
import {
  euler,
  rows,
  quaternion,
  chain,
  tr,
  forward,
  origin,
  planar,
  inverse,
  pinhole,
  handEye,
  unproject,
  depth,
  grasp,
  constraints,
} from './spatial'

const fmt = (n: number, d = 2) => (Math.abs(n) < 0.5 * 10 ** -d ? (0).toFixed(d) : n.toFixed(d))
export function matrix(m: number[][], d = 3) {
  const rigid = m.length === 4 && m[0].length === 4
  return (
    '\\begin{bmatrix}' +
    m
      .map((row, i) =>
        row
          .map((v, j) =>
            rigid && i === 3
              ? Number(v.toFixed(d))
              : rigid && j === 3
                ? '\\color{#53def7}{' + fmt(v, 2) + '}'
                : fmt(v, d),
          )
          .join('&'),
      )
      .join('\\\\') +
    '\\end{bmatrix}'
  )
}
export function calculate(id: Id, v: number[]) {
  if (isExperiment(id)) return experiments[id](v)
  type Result = {
    title: string
    formula: string
    live: string
    label: string
    data: (string | number)[][]
  }
  const xyz = (p: Vector3) => p.toArray().map((value, i) => ['XYZ'[i], fmt(value), 'mm'])
  const out = (title: string, formula: string, live: string, label: string, data: Result['data']) => ({
    title,
    formula,
    live,
    label,
    data,
  })
  if (id === 'fk') {
    const { tool } = forward(v)
    return out(
      '齐次变换矩阵',
      '{}^0T_6=\\prod_{i=1}^{6}{}^{i-1}T_i',
      '{}^0T_6=' + matrix(rows(tool)),
      '末端位置',
      xyz(origin(tool)),
    )
  }
  if (id === 'rotation') {
    const R = euler(v)
    return out(
      '旋转矩阵',
      'R=R_z(\\psi) R_y(\\theta) R_x(\\phi)',
      'R=' + matrix(rows(R, 3)),
      '单位四元数',
      quaternion(R).map((x, i) => ['wxyz'[i], fmt(x, 4)]),
    )
  }
  if (id === 'transform' || id === 'pose') {
    const m = chain(tr(v[0], v[1], v[2]), euler(v.slice(3)))
    const p = id === 'pose' ? new Vector3(100, 70, 55) : new Vector3(80, 50, 40)
    return out(
      '齐次变换矩阵',
      'p_W=R\\,p_{local}+t',
      'T=' + matrix(rows(m)),
      '特征点 P · 世界系',
      xyz(p.applyMatrix4(m)),
    )
  }
  if (id === 'workspace') {
    const r = planar(v.slice(0, 2), v.slice(2))
    const lo = Math.abs(v[2] - v[3]),
      hi = v[2] + v[3]
    return out(
      '工作空间',
      '|L_1-L_2|\\le r\\le L_1+L_2',
      lo + '\\le ' + fmt(r.tip.length()) + '\\le ' + hi + '\\quad(\\mathrm{mm})',
      '末端坐标',
      xyz(r.tip).slice(0, 2),
    )
  }
  if (id === 'ik') {
    const r = inverse(v)
    return out(
      '解析逆解',
      'c_2=(x^2+y^2-L_1^2-L_2^2)/(2L_1L_2)',
      (r.ok ? 'q' : 'q_{\\rm near}') + '=' + matrix([r.q], 2) + '^\\circ',
      r.ok ? '目标可达' : '超出工作空间 · 显示最近构型',
      [
        ['目标半径', fmt(r.r), 'mm'],
        ['误差', fmt(Math.abs(r.r - r.tip.length())), 'mm'],
      ],
    )
  }
  if (id === 'jacobian') {
    const p = planar(v, [210, 170, 120]),
      singular = p.w < 1e-6
    return out(
      '位置雅可比矩阵 · mm/rad',
      '\\dot p=J(q)\\dot q',
      'J=' + matrix(p.jac, 2),
      singular ? '奇异构型' : '非奇异构型',
      [
        ['秩', singular ? 1 : 2],
        ['零空间维数', singular ? 2 : 1],
        ['可操作度', fmt(p.w, 1), 'mm²/rad²'],
      ],
    )
  }
  if (id === 'camera') {
    const p = pinhole(v)
    return out(
      '针孔投影',
      'Z_c[u,v,1]^T=K[R\\mid t]\\,\\tilde P_w',
      'K=' + matrix(p.K, 0),
      p.inside ? '画面内' : '画面外',
      [
        ['u', fmt(p.u), 'px'],
        ['v', fmt(p.v), 'px'],
        ['深度', fmt(p.camera.z), 'mm'],
      ],
    )
  }
  if (id === 'calibration') {
    const p = handEye(v)
    return out(
      '候选手眼变换 · mm',
      'AX=XB,\\quad E=(AX)^{-1}XB',
      'X=' + matrix(rows(p.X)),
      '双帧一致性',
      [
        ['板心距离', fmt(p.boardError, 3), 'mm'],
        ['AX / XB 平移', fmt(p.error, 3), 'mm'],
        ['AX / XB 转角', fmt(p.angle, 3), '°'],
      ],
    )
  }
  if (id === 'depth') {
    const [u, w, , f, step] = v,
      z = depth(v, u, w)
    return out(
      '深度反投影',
      'P_c=ZK^{-1}[u,v,1]^T',
      'P_c=' + fmt(z) + matrix([[(u - 320) / f, (w - 240) / f, 1]], 4) + '^T',
      '相机坐标',
      [...xyz(unproject(u, w, z, f)), ['点数', Math.ceil(640 / step) * Math.ceil(480 / step)]],
    )
  }
  if (id === 'grasp') {
    const g = grasp(v)
    return out(
      '抓取质量',
      'Q=\\mathbf{1}_{\\rm fit}\\max(0,1-|\\alpha|/\\phi)(1-|s|/70)',
      '\\phi=\\arctan\\mu=' + fmt(g.cone) + '^\\circ,\\qquad Q=' + fmt(g.score, 3),
      g.fits ? (g.score > 0 ? '有效候选' : '摩擦裕度不足') : g.inside ? '开口不足' : '接触点超出侧面',
      [
        ['所需开口', fmt(g.spread), 'mm'],
        ['摩擦裕度', fmt(g.margin), '°'],
      ],
    )
  }
  const c = constraints(v)
  return out(
    '可行性检查',
    'd(O,\\overline{AB})=\\min_{0\\le t\\le1}\\|O-A-t(B-A)\\|',
    's_{\\rm path}=d(O,\\overline{BP})-r-36=' + fmt(c.clearance) + '\\ \\mathrm{mm}',
    c.ok ? '约束全部通过' : '约束未通过',
    [
      [c.sight > 0 ? '视线净距' : '已遮挡', fmt(c.sight), 'mm'],
      [c.clearance > 0 ? '安全间隙' : '发生碰撞', fmt(c.clearance), 'mm'],
      [c.reach >= 0 ? '可达余量' : '超出范围', fmt(c.reach), 'mm'],
    ],
  )
}
