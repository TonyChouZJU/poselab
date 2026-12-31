import { useState, useRef, useEffect } from 'react'
import {
  Download,
  BookKey,
  ArrowRight,
  ChevronRight,
  Layers,
  FlaskConical,
  BookOpen,
  NotebookPen,
} from 'lucide-react'
import { Blueprint, accents } from '../components/Blueprint'
import { makeViewer, coverPose } from '../three/viewer'
import { ids, modules, course, type Id } from '../curriculum'
import { outlines } from '../curriculum/path'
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
export function Home() {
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
          </div>
          <div className="welcomeActions">
            <a href="#intro" className="primary">
              入门导读
              <ArrowRight />
            </a>
            <a href="#notation" className="outline">
              <BookKey />
              数学速查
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
            return (
              <a
                className="panel tile"
                key={title}
                href={'#' + ids[0]}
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
            <Links lessons={ids} />
          </section>
        ))
      )}
    </div>
  )
}
function Links({ lessons }: { lessons: Id[] }) {
  return (
    <div className="quickLinks">
      {lessons.map((id) => (
        <a key={id} href={'#' + id}>
          {course[id].short ?? course[id].name}
          <ChevronRight size={13} />
        </a>
      ))}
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
