import { useState } from 'react'
import { ArrowDownRight, Download } from 'lucide-react'
import { lessons } from '../../curriculum/foundationSteps'
import { MathBlock } from '../Notation'
import { useStudy } from './Session'
import { fmt } from '../../experiments/signals'
import { deg, forward, origin, inverse, planar, euler } from '../../experiments/spatial'
import { Vector3 } from 'three'
import type { FoundationId } from '../../experiments/foundations'

const scripts = import.meta.glob<string>('../../../examples/foundations/*.py', {
  query: '?raw',
  import: 'default',
  eager: true,
})

function worked(id: FoundationId, values: number[]) {
  const [a, b, c, d] = values
  const point = (p: Vector3) =>
    '(' +
    p
      .toArray()
      .map((x) => fmt(x))
      .join(', ') +
    ')'
  switch (id) {
    case 'feedback': {
      const raw = a * (100 - c),
        speed = Math.min(b, raw)
      return (
        '第 0 步读到 ' +
        c +
        ' cm，原始速度指令为 ' +
        fmt(raw) +
        ' cm/s。限速后执行 ' +
        fmt(speed) +
        ' cm/s，第一步到达 ' +
        fmt(speed * 0.05) +
        ' cm。此时尚未加入漂移。'
      )
    }
    case 'rotation':
      return (
        '把局部 X 单位向量写到世界系，得到 ' +
        point(new Vector3(1, 0, 0).applyMatrix4(euler(values))) +
        '。这正是页首旋转矩阵的第一列。'
      )
    case 'transform': {
      const p = new Vector3(80, 50, 40).applyMatrix4(euler(values.slice(3)))
      return (
        '页首点 P 经旋转变为 ' +
        point(p) +
        ' mm，再加平移，世界坐标为 ' +
        point(p.add(new Vector3(a, b, c))) +
        ' mm。'
      )
    }
    case 'workspace':
      return (
        '末杆朝向为 ' +
        (a + b) +
        '°。当前两杆伸直时能到 ' +
        (c + d) +
        ' mm，完全折回时距离基座 ' +
        Math.abs(c - d) +
        ' mm。'
      )
    case 'fk': {
      const { frames } = forward(values)
      return (
        '前三节走完，原点在 ' +
        point(origin(frames[3])) +
        ' mm。再乘后三节，工具原点在 ' +
        point(origin(frames[6])) +
        ' mm。'
      )
    }
    case 'ik': {
      const out = inverse(values)
      return (
        '目标半径为 ' +
        fmt(out.r) +
        ' mm，肘角余弦的未裁剪值为 ' +
        fmt((out.r ** 2 - 300 ** 2 - 220 ** 2) / (2 * 300 * 220), 5) +
        '。' +
        (out.ok ? '当前分支为' : '此处无实数解，边界投影的角度为') +
        ' (' +
        out.q.map((x) => fmt(x)).join(', ') +
        ')°。'
      )
    }
    case 'jacobian': {
      const { jac } = planar(values, [210, 170, 120])
      return (
        '若只有第一关节以 1 rad/s 运动，读出第一列即可得到此刻的末端速度 (' +
        fmt(jac[0][0]) +
        ', ' +
        fmt(jac[1][0]) +
        ') mm/s。'
      )
    }
  }
}

export function Extension({ intro = false }: { intro?: boolean }) {
  const { id, inputs, meta } = useStudy()
  const steps = lessons[id].steps
  return (
    <>
      {(intro ? steps.slice(0, 1) : steps.slice(1)).map(([name, text, formula, read], i) => (
        <section className="step" key={name}>
          <h3>
            <span>0{intro ? 1 : 5 + i}</span>
            {name}
          </h3>
          <p>{text}</p>
          <MathBlock s={formula} />
          <p>{read}</p>
          {intro && (
            <p className="studyInsight">
              <b>代入页首参数　</b>
              {worked(id, inputs.slice(0, inputs.length - meta.extras.length))}
            </p>
          )}
        </section>
      ))}
      {!intro && (
        <button
          className="studyGo"
          onClick={() => document.getElementById(id + '/factors')?.scrollIntoView({ block: 'start' })}
        >
          改变一个条件，观察结果 <ArrowDownRight size={15} />
        </button>
      )}
    </>
  )
}

function highlight(source: string) {
  return source
    .split(
      /(#[^\n]*|"""[^\n]*?"""|"[^"\n]*"|\b(?:def|import|return|from|for|while|yield|in|if|else|or|and|raise|nonlocal|not)\b|\b\d+(?:\.\d+)?\b)/g,
    )
    .map((token, i) =>
      i % 2 ? (
        <span
          key={i}
          className={
            token.startsWith('#')
              ? 'pyComment'
              : token.startsWith('"')
                ? 'pyText'
                : /^\d/.test(token)
                  ? 'pyNumber'
                  : 'pyKeyword'
          }
        >
          {token}
        </span>
      ) : (
        token
      ),
    )
}

export function StudyCode() {
  const { id, inputs, meta, summary } = useStudy()
  const src = scripts['../../../examples/foundations/' + id + '.py']
  const [all, toggle] = useState(false)
  const run = src.slice(src.indexOf('def run('), src.indexOf('if __name__')).trim()
  return (
    <section className="studyCode">
      <h3>复现「影响因素」的当前设置</h3>
      <p>
        下载独立脚本，用 Python 3.8
        或更新版本在脚本目录运行。无需安装第三方包。下面的参数会随页面变化，省略全部参数则使用初始设置。
      </p>
      <div className="codeBox">
        <div>
          <b>Python · {id}.py</b>
          <a download={id + '.py'} href={'data:text/x-python;charset=utf-8,' + encodeURIComponent(src)}>
            <Download size={15} />
            下载完整实验
          </a>
        </div>
        <pre>
          <code>{'python3 ' + id + '.py ' + inputs.join(' ')}</code>
        </pre>
        <div>网页参考读数</div>
        <pre className="output">{summary}</pre>
      </div>
      <p>{meta.code}</p>
      <div className="studyButtons">
        {['核心计算', '完整脚本'].map((s, i) => (
          <button key={s} aria-pressed={all === !!i} onClick={() => toggle(!!i)}>
            {s}
          </button>
        ))}
      </div>
      <div className="codeBox">
        <pre>
          <code>{highlight(all ? src : run)}</code>
        </pre>
      </div>
      <h3>基础算例 · 固定参数</h3>
    </section>
  )
}
