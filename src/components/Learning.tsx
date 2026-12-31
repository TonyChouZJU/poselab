import { goals } from '../curriculum/path'
import { resources } from '../curriculum/resources'
import { useState } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import {
  ExternalLink,
  Target,
  BookOpen,
  Sigma,
  ClipboardCheck,
  Lightbulb,
  Check,
  ChevronDown,
} from 'lucide-react'
import { course, type Id } from '../curriculum'
import { rows, forward, pinhole, handEye } from '../experiments/spatial'
import { matrix, calculate } from '../experiments/readouts'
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
        {[Sigma, BookOpen, ClipboardCheck, Target].map((Icon, i) => (
          <button key={i} className={tab === i ? 'selected' : ''} onClick={() => show(i)}>
            <Icon />
            {['实时计算', '原理讲解', '随堂练习', '应用与验收'][i]}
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
      ) : tab === 3 ? (
        <div className="article practice">
          <h3>现场问题</h3>
          <p>{goals[id][0]}</p>
          <h3>验收任务</h3>
          <p>
            <b>L2 全员实践</b>
            {goals[id][1]}
          </p>
          <p>
            <b>L3 主责应用</b>
            {goals[id][2]}
          </p>
          <h3>延伸阅读</h3>
          {resources(id).map(([name, href], i) => (
            <a key={href} target="_blank" rel="noopener noreferrer" href={href}>
              <b>{i ? '选读' : '先读'}</b>
              {name}
              <ExternalLink size={14} />
            </a>
          ))}
        </div>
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
