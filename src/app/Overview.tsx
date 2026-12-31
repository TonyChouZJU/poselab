import { useState, useRef, useEffect } from 'react'
import {
  Download,
  CalendarDays,
  ArrowRight,
  ChevronRight,
  Check,
  Layers,
  FlaskConical,
  BookOpen,
  Users,
  BookMarked,
  NotebookPen,
} from 'lucide-react'
import { Blueprint, accents } from '../components/Blueprint'
import { makeViewer, coverPose } from '../three/viewer'
import { ids, modules, course, type Id } from '../curriculum'
import { outlines, weeks, teams } from '../curriculum/path'
import { resources } from '../curriculum/resources'

function ArmCover() {
  const host = useRef<HTMLDivElement>(null),
    svg = useRef<SVGSVGElement>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    try {
      const cover = makeViewer(host.current!, svg.current!, true)
      cover.update('fk', coverPose, true, false, false, -1)
      return cover.close
    } catch {
      setFailed(true)
    }
  }, [])
  return (
    <div className="viewport armCover" ref={host} aria-label="可拖动旋转的机械臂">
      <svg style={{ display: 'none' }} ref={svg} />
      {failed && <Blueprint i={1} />}
    </div>
  )
}
type Progress = { completed: Id[]; last?: Id }
export function Home({ completed, last }: Progress) {
  const resume =
    last && !completed.includes(last) ? last : (ids.find((k) => !completed.includes(k)) ?? ids[0])
  const [list, setList] = useState(false)
  return (
    <div className="home">
      <section className="banner panel">
        <ArmCover />
        <div className="welcome">
          <div className="eyebrow">
            <i />
            EMBODIED ROBOTICS
          </div>
          <h1>具身机器人学习系统</h1>
          <div className="meta">
            <span>
              <Layers />8 个模块
            </span>
            <span>
              <FlaskConical /> {ids.length} 个交互实验
            </span>
            <span>
              <CalendarDays />8 周学习计划
            </span>
          </div>
          <div className="welcomeActions">
            <a href={'#' + resume} className="primary">
              {last || completed.length ? '继续学习' : '开始学习'}
              <ArrowRight />
            </a>
            <a href="#plan" className="outline">
              <CalendarDays />
              学习计划
            </a>
          </div>
        </div>
      </section>
      <div className="moduleTitle">
        <h2>课程模块</h2>
        <button onClick={() => setList(!list)}>
          {list ? <Layers /> : <BookOpen />}
          {list ? '模块视图' : '全部课程'}
        </button>
      </div>
      {!list ? (
        <section className="cards">
          {modules.map(({ title, ids }, i) => {
            const done = ids.filter((k) => completed.includes(k)).length
            const focus = ids.find((k) => !completed.includes(k)) ?? ids[0]
            return (
              <a
                className="panel tile"
                key={title}
                href={'#' + focus}
                style={{ '--accent': accents[i] } as React.CSSProperties}
              >
                <div className="illustration">
                  <span>0{i + 1}</span>
                  <Blueprint i={i} />
                </div>
                <h3>
                  {title}
                  <ChevronRight size={17} />
                </h3>
                <p>{outlines[i]}</p>
                <div className="meter">
                  <div className="rail">
                    <i style={{ width: (100 * done) / ids.length + '%' }} />
                  </div>
                  {done} / {ids.length} 节
                </div>
              </a>
            )
          })}
        </section>
      ) : (
        modules.map(({ title, ids }, i) => (
          <section key={title} className="panel block">
            <h3>
              0{i + 1}　{title}
            </h3>
            <Links lessons={ids} completed={completed} />
          </section>
        ))
      )}
    </div>
  )
}
function Links({ lessons, completed }: { lessons: Id[]; completed: Id[] }) {
  return (
    <div className="quickLinks">
      {lessons.map((id) => (
        <a key={id} href={'#' + id} className={completed.includes(id) ? 'passed' : ''}>
          {completed.includes(id) && <Check size={14} />}
          {course[id].short ?? course[id].name}
          <ChevronRight size={13} />
        </a>
      ))}
    </div>
  )
}
export function Plan({ completed }: Progress) {
  const [idx, select] = useState(
    Math.max(
      0,
      modules.findIndex((m) => m.ids.some((k) => !completed.includes(k))),
    ),
  )
  const [topic, owner, review, task, output] = weeks[idx]
  return (
    <div className="overview">
      <h1>8 周学习计划</h1>
      <p>建议每周投入 5–8 小时。先预测，再结对实验，最后交给另一组复验。</p>
      <section className="panel block">
        <div className="weekTabs">
          {weeks.map((w, i) => (
            <button key={w[0]} aria-pressed={idx === i} onClick={() => select(i)}>
              第 {i + 1} 周
            </button>
          ))}
        </div>
        <h2>
          <CalendarDays />
          {topic}
        </h2>
        <p>
          主讲　{owner}　 /　复验　{review}
        </p>
        <Links lessons={modules[idx].ids} completed={completed} />
        <h3>结对实践</h3>
        <p>{task}</p>
        <h3>本周交付</h3>
        <p>{output}</p>
      </section>
      <h2>
        <Users />
        团队分工
      </h2>
      <p>
        7 人按 3 + 2 + 2 分组，8 人按 3 + 3 + 2 分组。组内双人轮换实现与复核，强化学习由 B、C
        两组共同研究。
      </p>
      <div className="teams">
        {teams.map(([g, name, n, a, b]) => (
          <section key={g} className="panel block">
            <h3>
              {g} 组 · {name}
            </h3>
            <p>{n}</p>
            <p>
              {a}
              <br />
              {b}
            </p>
          </section>
        ))}
      </div>
      <h2>
        <BookMarked />
        能力验收
      </h2>
      <p>
        L1　能解释输入、输出与假设。　L2　全员可独立复算并预测参数影响。
        <br />
        L3　每个方向至少两人能诊断陌生故障，由他人复验。　L4　结合项目开展独立研究。
      </p>
    </div>
  )
}
export function Library({ notes, reading }: { notes: Record<string, string>; reading: boolean }) {
  const items = ids.filter((id) => notes[id]?.trim())
  function downloadNotes() {
    const md = [
      '# Embodied Lab 学习笔记',
      ...items.map((id) => '## ' + course[id].name + '\n\n' + notes[id].trim()),
    ].join('\n\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([md + '\n'], { type: 'text/markdown;charset=utf-8' }))
    link.download = 'embodied-lab-notes.md'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  return (
    <div className="overview">
      <h1>{reading ? '学习资料' : '我的笔记'}</h1>
      {reading ? (
        <>
          <p>按模块整理一手课程、论文、源码与产业案例。外部链接需联网访问。</p>
          {modules.map(({ ids, title }, i) => (
            <section className="panel block" key={title}>
              <h3>
                0{i + 1}　{title}
              </h3>
              {ids.map((id) => (
                <div key={id} className="references">
                  <a href={'#' + id}>{course[id].name}</a>
                  {resources(id).map(([label, url], i) => (
                    <a key={url} target="_blank" rel="noopener noreferrer" href={url}>
                      <small>{i ? '选读' : '先读'}</small>
                      {label}
                    </a>
                  ))}
                </div>
              ))}
            </section>
          ))}
        </>
      ) : (
        <>
          <p>共 {items.length} 条笔记，保存在此浏览器。进入课程后可按 N 编辑。</p>
          {items.length > 0 && (
            <button className="noteAction" onClick={downloadNotes}>
              <Download size={16} />
              导出 Markdown
            </button>
          )}
          {!items.length ? (
            <a href="#feedback" className="block panel empty">
              <NotebookPen />
              进入课程，记录第一条笔记
              <ArrowRight />
            </a>
          ) : (
            items.map((id) => (
              <a key={id} href={'#' + id} className="block panel saved">
                <h3>
                  {course[id].name}
                  <ChevronRight size={17} />
                </h3>
                <p>{notes[id]}</p>
              </a>
            ))
          )}
        </>
      )}
    </div>
  )
}
