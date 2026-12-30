import { useState } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import { BookOpen, Sigma, ClipboardCheck, Lightbulb, Check, ChevronDown } from 'lucide-react'
import { Vector3 } from 'three'
import { course, type Id } from './course'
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
} from './math'

const fmt = (n: number, d = 2) => (Math.abs(n) < 0.5 * 10 ** -d ? (0).toFixed(d) : n.toFixed(d))
function matrix(m: number[][], d = 3) {
  const rigid = m.length === 4 && m[0].length === 4
  return (
    '\\begin{bmatrix}' +
    m
      .map((row, i) =>
        row
          .map((v, j) =>
            rigid && i === 3 ? v : rigid && j === 3 ? '\\color{#53def7}{' + fmt(v, 1) + '}' : fmt(v, d),
          )
          .join('&'),
      )
      .join('\\\\') +
    '\\end{bmatrix}'
  )
}
function MathBlock({ s }: { s: string }) {
  return (
    <div
      className="math"
      dangerouslySetInnerHTML={{
        __html: katex.renderToString(s, { displayMode: true, strict: 'ignore', throwOnError: true }),
      }}
    />
  )
}

function calculate(id: Id, v: number[]) {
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
    return out('手眼变换', 'AX=XB,\\quad E=(AX)^{-1}XB', 'X=' + matrix(rows(p.X)), '运动残差', [
      ['平移', fmt(p.error, 3), 'mm'],
      ['旋转', fmt(p.angle, 3), '°'],
    ])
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

function Results({ id, values }: { id: Id; values: number[] }) {
  const { title, formula, live, label, data } = calculate(id, values)
  const [step, pick] = useState(0)
  return (
    <>
      <div className="results">
        <section className="matrix">
          <h3>{title}</h3>
          <div className="formulas">
            <MathBlock s={formula} />
            <MathBlock s={live} />
          </div>
        </section>
        <section className="readings">
          <h3>
            {label}
            {id === 'fk' && <span> (mm)</span>}
          </h3>
          {data.map(([axis, x, u], i) => (
            <div className="reading" key={i}>
              <span className={'XYZ'.includes(String(axis)) ? 'axis ' + axis : ''}>{axis}</span>
              <b>{x}</b>
              {id !== 'fk' && <small>{u}</small>}
            </div>
          ))}
        </section>
      </div>
      {id === 'fk' && (
        <details>
          <summary>
            <ChevronDown size={16} />
            分解关节变换
          </summary>
          <div className="stepTabs">
            {values.map((_, i) => (
              <button key={i} className={step === i ? 'on' : ''} onClick={() => pick(i)}>
                J{i + 1}
              </button>
            ))}
          </div>
          <div className="formulas">
            <MathBlock
              s={'{}^{' + step + '}T_{' + (step + 1) + '}=' + matrix(rows(forward(values).local[step]))}
            />
            <MathBlock
              s={'{}^0T_{' + (step + 1) + '}=' + matrix(rows(forward(values).frames[step + 1]))}
            />
          </div>
        </details>
      )}
      {id === 'camera' && (
        <details>
          <summary>
            <ChevronDown size={16} />
            查看外参矩阵
          </summary>
          <MathBlock s={'{}^cT_w=' + matrix(rows(pinhole(values).extrinsic))} />
        </details>
      )}
      {id === 'calibration' && (
        <details>
          <summary>
            <ChevronDown size={16} />
            比较两条运动链
          </summary>
          <div className="formulas">
            <MathBlock s={'AX=' + matrix(rows(handEye(values).left))} />
            <MathBlock s={'XB=' + matrix(rows(handEye(values).right))} />
          </div>
        </details>
      )}
    </>
  )
}

export function Learning({
  id,
  values,
  done,
  toggle,
}: {
  id: Id
  values: number[]
  done: boolean
  toggle: () => void
}) {
  const [tab, show] = useState(0)
  const [answer, setAnswer] = useState(-1)
  const lesson = course[id],
    [question, options, key, explanation] = lesson.quiz
  return (
    <section className="panel learning">
      <div className="tabs">
        {[Sigma, BookOpen, ClipboardCheck].map((Icon, i) => (
          <button key={i} className={tab === i ? 'selected' : ''} onClick={() => show(i)}>
            <Icon />
            {['实时计算', '原理讲解', '随堂练习'][i]}
          </button>
        ))}
        {tab === 0 && (
          <span className="sync">
            <i />
            实时更新
          </span>
        )}
      </div>
      {tab === 0 ? (
        <Results {...{ id, values }} />
      ) : tab === 1 ? (
        <div className="article">
          {lesson.theory.map(([title, body, s], i) => (
            <div key={title}>
              <h3>
                {i + 1}. {title}
              </h3>
              <p>{body}</p>
              <MathBlock s={s} />
            </div>
          ))}
          <button className="outline" onClick={() => show(2)}>
            进入随堂练习
          </button>
        </div>
      ) : (
        <div className="article">
          <div className="task">
            <Lightbulb size={18} />
            {lesson.task}
          </div>
          <h3>{question}</h3>
          {options.map((option, i) => (
            <button
              className={'option ' + (answer === i ? (i === key ? 'correct' : 'incorrect') : '')}
              onClick={() => setAnswer(i)}
              key={i}
            >
              <b>{'ABC'[i]}</b>
              {option}
              {answer === i && i === key && <Check size={17} />}
            </button>
          ))}
          {answer >= 0 && (
            <p>
              {answer === key ? '回答正确。' : '再想一想。'}
              {explanation}
            </p>
          )}
          {answer === key && !done && (
            <button className="primary" onClick={toggle}>
              标记本节完成
            </button>
          )}
        </div>
      )}
    </section>
  )
}
