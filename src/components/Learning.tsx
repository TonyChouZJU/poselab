import { type ReactNode, type RefObject, Fragment } from 'react'
import { isFoundation } from '../experiments/foundations'
import { Scope } from './foundations/Session'
import { Factors, StudyLink } from './foundations/Factors'
import { Extension, StudyCode } from './foundations/Guide'
import { HandEyeSession } from './handeye/Session'
import { Workbench } from './handeye/Workbench'
import { Accuracy } from './handeye/Accuracy'
import { BeforePair, AfterPair, OpenCVCode } from './handeye/Guide'
import '../styles/handeye.css'
import { resources, upstream } from '../curriculum/resources'
import { context } from '../curriculum/guides/context'
import { guides } from '../curriculum/guides'
import { course, type Id } from '../curriculum'
import { useState, useRef, useEffect, memo, useCallback } from 'react'
import {
  ChartNoAxesCombined,
  BookOpen,
  Check,
  ChevronDown,
  Code2,
  Download,
  ExternalLink,
  FlaskConical,
  Lightbulb,
  Sigma,
  ArrowUpRight,
  Play,
  BookKey,
  MousePointer2,
} from 'lucide-react'
import { Diagram, DiagramContext } from './diagrams'
import { ChainMatrices, Deployment } from './Calibration'
import { Lab } from './Lab'
import { MathBlock, Dictionary } from './Notation'
import { bridges, observations } from '../experiments/bridges'
import { physics } from '../experiments/physics'
import { decision } from '../experiments/decision'
import { learning } from '../experiments/learning'
import { rows, forward, pinhole, handEye } from '../experiments/spatial'
import { matrix, calculate } from '../experiments/readouts'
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
        <p className="modelNote">
          本实验用两次无噪声观测检验候选 X。安装真值为平移 (75, 0, 35) mm、绕手腕 Z 轴偏航 20°。只估计 X
          方向偏移和偏航角。播放时固定这两个估计，让相对偏航变化，同时加入其 18% 的绕 X
          轴转动。机械臂形状用于示意，计算直接使用给定的手腕位姿。
        </p>
      )}
      {id === 'calibration' && (
        <details>
          <summary>
            <ChevronDown size={16} />
            逐步比较两条变换链
          </summary>
          <ChainMatrices values={values} />
        </details>
      )}
    </>
  )
}

function experimentUrl(id: Id) {
  const file =
    id in bridges
      ? 'bridges'
      : id in decision
        ? 'decision'
        : id in physics
          ? 'physics'
          : id in learning
            ? 'learning'
            : id === 'astar'
              ? 'planning'
              : id === 'pose'
                ? 'readouts'
                : 'spatial'
  return 'https://github.com/TonyChouZJU/embodied-lab/blob/main/src/experiments/' + file + '.ts'
}
function Source({ id }: { id: Id }) {
  const g = guides[id]
  const short = id + (isFoundation(id) ? '_basic' : '') + '.py'
  const src = upstream[id]
  const links = [...(src ? [src] : []), ...resources(id).filter((row) => row[1] !== src?.[1])]
  return (
    <section
      className="panel article reader source"
      id={id === 'calibration' ? 'calibration/opencv' : isFoundation(id) ? id + '/python' : undefined}
      data-chapter="3"
    >
      <h2>
        <Code2 />
        代码解读
      </h2>
      {id === 'calibration' && <OpenCVCode />}
      {isFoundation(id) && <StudyCode />}
      <p>{g.read}</p>
      <div className="codeBox">
        <div>
          <b>Python 3 · {short}</b>
          <a
            download={short}
            href={
              'data:text/x-python;charset=utf-8,' +
              encodeURIComponent('# ' + g.title + '\n' + g.python + '\n')
            }
          >
            <Download size={15} />
            下载示例
          </a>
        </div>
        <pre>
          <code>{g.python}</code>
        </pre>
        <div>运行结果</div>
        <pre className="output">{g.output}</pre>
      </div>
      <p className="footnote">
        示例按案例中的固定数值复算关键步骤，仅用 Python 标准库。下载后在终端运行{' '}
        <code>python3 {short}</code>。
      </p>
      <h3>对照源码与资料</h3>
      <div className="sources">
        <a href={experimentUrl(id)} target="_blank" rel="noopener noreferrer">
          <b>本页实现</b>Embodied Lab · {id}
          <ExternalLink size={14} />
        </a>
        {links.map(([name, href], i) => (
          <a key={href} href={href} target="_blank" rel="noopener noreferrer">
            <b>{src && i === 0 ? '相关项目' : '延伸阅读'}</b>
            {name}
            <ExternalLink size={14} />
          </a>
        ))}
      </div>
    </section>
  )
}
const Explanation = memo(function Explanation({
  id,
  apply,
  children,
}: {
  id: Id
  apply: (i: number) => void
  children?: ReactNode
}) {
  const lesson = course[id],
    g = guides[id]
  const related = context[id]
  const [question, options, key, explanation] = lesson.quiz
  const [answer, choose] = useState(-1)
  return (
    <>
      <div
        className="walkthrough"
        id={id === 'calibration' || isFoundation(id) ? id + '/theory' : undefined}
        data-chapter="1"
      >
        <div className="panel article reader derivation">
          <h2>
            <Sigma />
            原理与推导
          </h2>
          {id === 'calibration' && <BeforePair />}
          {isFoundation(id) && <Extension intro />}
          {lesson.theory.map(([name, body, s], i) => (
            <section className="step" key={name}>
              <h3>
                <span>0{i + (id === 'calibration' ? 4 : isFoundation(id) ? 2 : 1)}</span>
                {name}
              </h3>
              <p>{body}</p>
              <MathBlock s={s} />
              <p>{g.steps[i][0]}</p>
              <MathBlock s={g.steps[i][1]} />
              <Diagram id={id} step={i} />
            </section>
          ))}
          {id === 'calibration' && <AfterPair />}
          {isFoundation(id) && <Extension />}
          {(id === 'vla' || id === 'world' || id === 'calibration') && <Deployment id={id} />}
        </div>
        <div className="panel glossaryBox">
          <h2>
            <BookKey />
            本节符号
          </h2>
          <Dictionary symbols={g.symbols} />
          <a href="#notation">
            数学速查 <ArrowUpRight size={16} />
          </a>
        </div>
      </div>
      {children}
      <section
        className="panel article reader scenario"
        data-chapter={id === 'calibration' ? undefined : 2}
      >
        <h2>
          <Lightbulb />
          {g.title}
        </h2>
        <p>{lesson.task}</p>
        <div className="variants">
          {g.cases.map((c, i) => (
            <div key={i}>
              <h3>实验 {'AB'[i]}</h3>
              <p>{c.text}</p>
              <button className="outline" onClick={() => apply(i)}>
                <Play size={13} />
                载入实验 {'AB'[i]}
              </button>
            </div>
          ))}
        </div>
        {related && (
          <section className="context">
            <h3>{related[0]}</h3>
            <p>{related[1]}</p>
            <div className="quickLinks">
              {[related[2], related[3]].map((i) => (
                <a key={i} href={'#' + i}>
                  {course[i].name}
                  <ArrowUpRight size={15} />
                </a>
              ))}
            </div>
          </section>
        )}
        <div className="think">
          <h3>想一想　{question}</h3>
          {options.map((option, i) => (
            <button
              key={i}
              onClick={() => choose(i)}
              className={'option ' + (answer === i ? (answer === key ? 'correct' : 'incorrect') : '')}
            >
              <b>{'ABC'[i]}</b>
              {option}
              {answer === i && answer === key && <Check size={17} />}
            </button>
          ))}
          {answer >= 0 && (
            <p role="status">
              {answer === key ? '对。' : '再想一想。'}
              {explanation}
            </p>
          )}
        </div>
      </section>
      <Source id={id} />
    </>
  )
})

function Samples({ threshold }: { threshold: number }) {
  return (
    <div className="samples">
      <h3>抓取记录 · 绿色为抓稳，橙色为抓空</h3>
      <div>
        {observations.map(([score, ok]) => (
          <span key={score} className={ok ? 'safe' : 'risk'}>
            {score}
            <small>{score >= threshold ? '放行' : '拒绝'}</small>
          </span>
        ))}
      </div>
    </div>
  )
}
const sections = ['交互实验', '原理推导', '应用案例', '代码解读', '精度分析']
export function Learning({
  handeyeRecord,
  id,
  values,
  update,
}: {
  handeyeRecord: RefObject<string>
  id: Id
  values: number[]
  update: (v: number[]) => void
}) {
  const [active, select] = useState(0)
  const [revision, bump] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const g = guides[id]
  const selected = g.cases.findIndex((c) => c.values.every((v, i) => values[i] === v))
  const jump = useCallback((i: number) => {
    if (i !== 0) bump((n) => n + 1)
    root.current
      ?.querySelector<HTMLElement>('[data-chapter="' + i + '"]')
      ?.scrollIntoView({ block: 'start' })
    select(i)
  }, [])
  const apply = useCallback(
    (i: number) => {
      bump((n) => n + 1)
      update([...guides[id].cases[i].values])
      jump(id === 'calibration' ? 2 : 0)
    },
    [id, update, jump],
  )
  useEffect(() => {
    const main = root.current!.closest('main')!
    const sections = Array.from(root.current!.querySelectorAll<HTMLElement>('[data-chapter]'))
    function read() {
      const top = main.getBoundingClientRect().top + 90
      let next = 0
      for (let i = 1; i < sections.length; i++)
        if (sections[i].getBoundingClientRect().top <= top) next = Number(sections[i].dataset.chapter)
      if (main.scrollTop + main.clientHeight >= main.scrollHeight - 3) next = 3
      select(next)
    }
    read()
    main.addEventListener('scroll', read, { passive: true })
    return () => main.removeEventListener('scroll', read)
  }, [id])
  const base = isFoundation(id)
  const calibration = id === 'calibration'
  const Wrapper = calibration ? HandEyeSession : Fragment
  const switches = (
    <div className="switches">
      <MousePointer2 size={14} />
      对照实验
      {g.cases.map((_, i) => (
        <button
          key={i}
          aria-label={'切换实验 ' + 'AB'[i]}
          aria-pressed={selected === i}
          onClick={() => apply(i)}
        >
          {'AB'[i]}
        </button>
      ))}
    </div>
  )
  const experiment = (
    <div>
      <Lab {...{ id, values, update, revision }} />
      {id === 'threshold' && <Samples threshold={values[0]} />}
      {selected >= 0 && (
        <div className="caseInfo">
          <b>实验 {'AB'[selected]}</b>
          <p>{g.cases[selected].text}</p>
        </div>
      )}
      {base && <StudyLink jump={jump} />}
      <section className="panel learning">
        <div className="resultHead">
          <h2>
            <Sigma />
            实时计算
          </h2>
          <button onClick={() => jump(1)}>
            查看推导与符号 <ChevronDown size={14} />
          </button>
        </div>
        <Results key={id} {...{ id, values }} />
      </section>
    </div>
  )
  return (
    <Wrapper>
      <div
        className={'lessonBody' + (calibration ? ' handEyeLesson' : base ? ' foundationLesson' : '')}
        ref={root}
      >
        <div className="tabs inPage">
          {(calibration || base ? [0, 1, 4, 2, 3] : [0, 1, 2, 3]).map((i) => {
            const Icon = [FlaskConical, Sigma, BookOpen, Code2, ChartNoAxesCombined][i]
            return (
              <button
                key={i}
                className={active === i ? 'selected' : ''}
                aria-current={active === i ? 'location' : undefined}
                onClick={() => jump(i)}
              >
                <Icon />
                {i === 4 && base ? '影响因素' : sections[i]}
              </button>
            )
          })}
          {!calibration && switches}
        </div>
        <DiagramContext.Provider
          value={{
            id,
            values,
            change: (next) => {
              bump((n) => n + 1)
              update(next)
            },
          }}
        >
          <Scope record={handeyeRecord}>
            <div data-chapter="0">
              {calibration ? <Workbench record={handeyeRecord} jump={() => jump(4)} /> : experiment}
            </div>
            <Explanation key={id} id={id} apply={apply}>
              {base && <Factors jump={jump} />}
              {calibration && (
                <>
                  <Accuracy jump={() => jump(0)} />
                  <section className="hePair" data-chapter="2">
                    <div className="hePairHeading">
                      <h2>双帧验证 · 眼在手上</h2>
                      {switches}
                    </div>
                    <p>
                      这是独立的两帧算例，对应推导
                      04–06。固定其余四个自由度，专门观察一个安装偏移或偏航误差如何影响闭合残差。参数与上方多帧求解分开。
                    </p>
                    {experiment}
                  </section>
                </>
              )}
            </Explanation>
          </Scope>
        </DiagramContext.Provider>
      </div>
    </Wrapper>
  )
}
