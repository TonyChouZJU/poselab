import logo from './logo.svg?inline'
import { useState, useEffect, useRef, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheckBig,
  CircleHelp,
  NotebookPen,
  PanelLeft,
  ArrowLeft,
  ArrowRight,
  X,
  BookOpen,
  Keyboard,
  Mouse,
  ListChecks,
} from 'lucide-react'
import { course, ids, chapters, initial, type Id } from './course'
import { Lab } from './Lab'
import { Learning } from './Learning'
import './style.css'

const current = () => ids.find((id) => location.hash === '#' + id) ?? 'fk'
function stored<T>(key: string, def: T) {
  try {
    return JSON.parse(localStorage.getItem('poselab-' + key) ?? 'null') ?? def
  } catch {
    return def
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem('poselab-' + key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
function Modal({ close, title, children }: { close: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <article>
        <header>
          <h2>{title}</h2>
          <button onClick={close} aria-label="关闭">
            <X size={20} />
          </button>
        </header>
        {children}
      </article>
    </dialog>
  )
}
function App() {
  const [id, select] = useState(current)
  const [values, update] = useState(() => initial(current()))
  const lesson = course[id],
    index = ids.indexOf(id)
  const [hidden, fold] = useState<number[]>([])
  const [collapsed, collapse] = useState(false)
  const [mobile, open] = useState(false)
  const [modal, setModal] = useState('')
  const [completed, complete] = useState<Id[]>(() => stored('done', []))
  const [notes, note] = useState<Record<string, string>>(() => stored('notes', {}))
  const [unsaved, warn] = useState(false)
  const done = completed.includes(id)
  const toggle = () => {
    const arr = done ? completed.filter((i) => i !== id) : [...completed, id]
    complete(arr)
    warn(!save('done', arr))
  }
  useEffect(() => {
    document.title = lesson.name + ' · PoseLab 具身智能实验室'
    function sync() {
      const target = current()
      select(target)
      update(initial(target))
      open(false)
      fold((v) => v.filter((i) => i !== course[target].group))
      document.querySelector('main')?.scrollTo(0, 0)
      window.scrollTo(0, 0)
    }
    function keydown(e: KeyboardEvent) {
      if (e.key === 'Escape') open(false)
      if (
        modal ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        (e.target as HTMLElement).matches('input,textarea,select')
      )
        return
      if (e.key === 'ArrowLeft' && index) location.hash = ids[index - 1]
      if (e.key === 'ArrowRight' && ids[index + 1]) location.hash = ids[index + 1]
      if (e.key === '?') setModal('help')
      if (e.key.toLowerCase() === 'n') setModal('notes')
    }
    window.addEventListener('hashchange', sync)
    window.addEventListener('keydown', keydown)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('keydown', keydown)
    }
  }, [index, modal, lesson])
  return (
    <div className={'shell' + (collapsed ? ' collapsed' : '') + (mobile ? ' drawer' : '')}>
      {mobile && <button aria-label="关闭目录" className="mask" onClick={() => open(false)} />}
      <aside>
        <div className="brand">
          <img src={logo} alt="" />
          PoseLab
          <button onClick={() => open(false)} aria-label="关闭">
            <X />
          </button>
        </div>
        <nav aria-label="课程目录">
          {chapters.map((chapter, g) => (
            <div key={chapter} className="chapter">
              <button
                className="chapterTitle"
                aria-expanded={!hidden.includes(g)}
                onClick={() => fold(hidden.includes(g) ? hidden.filter((i) => i !== g) : [...hidden, g])}
              >
                <span>0{g + 1}</span>
                {chapter}
                <ChevronDown size={15} />
              </button>
              {!hidden.includes(g) &&
                ids
                  .filter((i) => course[i].group === g)
                  .map((i) => {
                    const l = course[i]
                    return (
                      <a
                        href={'#' + i}
                        key={i}
                        aria-current={id === i ? 'page' : undefined}
                        onClick={() => open(false)}
                      >
                        <l.icon size={17} />
                        {l.short ?? l.name}
                        {completed.includes(i) && <Check className="passed" size={14} />}
                      </a>
                    )
                  })}
            </div>
          ))}
        </nav>
        <div className="progress">
          <div>
            <ListChecks size={17} />
            学习进度
            <span>
              <strong>{completed.length}</strong> / {ids.length}
            </span>
          </div>
          <div className="rail">
            <i style={{ width: (completed.length * 100) / ids.length + '%' }} />
          </div>
          {unsaved && <small>浏览器未能保存本次更改</small>}
        </div>
      </aside>
      <div className="page">
        <div className="bar">
          <button
            className="menu"
            title="切换课程目录"
            aria-label="切换课程目录"
            onClick={() =>
              window.matchMedia('(max-width: 960px)').matches ? open(!mobile) : collapse(!collapsed)
            }
          >
            <PanelLeft />
          </button>
          <span className="barline" />
          <div className="crumb">
            <span>具身智能基础</span>
            <ChevronRight />
            {chapters[lesson.group]}
            <ChevronRight />
            <strong>{lesson.short ?? lesson.name}</strong>
          </div>
          <button className="notes" onClick={() => setModal('notes')}>
            <NotebookPen />
            学习笔记{notes[id] && <i />}
          </button>
          <span className="barline" />
          <button
            className="help"
            title="使用帮助"
            aria-label="使用帮助"
            onClick={() => setModal('help')}
          >
            <CircleHelp />
          </button>
        </div>
        <main>
          <div className="content">
            <header className="intro">
              <div>
                <h1>
                  {lesson.name}
                  <span>{lesson.en}</span>
                </h1>
                <p>{lesson.desc}</p>
              </div>
              <div className="paging">
                <button
                  className="outline"
                  disabled={!index}
                  onClick={() => (location.hash = ids[index - 1])}
                >
                  <ArrowLeft />
                  上一节
                </button>
                {index < ids.length - 1 ? (
                  <button className="primary" onClick={() => (location.hash = ids[index + 1])}>
                    下一节
                    <ArrowRight />
                  </button>
                ) : (
                  <button className="primary" onClick={() => (location.hash = ids[0])}>
                    回到首节
                  </button>
                )}
              </div>
            </header>
            <Lab {...{ id, values, update }} />
            <Learning key={id} {...{ id, values, done, toggle }} />
            <footer>
              <button className={done ? 'done' : 'outline'} onClick={toggle}>
                <CircleCheckBig size={17} />
                {done ? '已完成本节' : '标记本节完成'}
              </button>
              {index < ids.length - 1 && (
                <a href={'#' + ids[index + 1]}>
                  下一节　{course[ids[index + 1]].name}
                  <ArrowRight size={17} />
                </a>
              )}
            </footer>
          </div>
        </main>
      </div>
      {modal === 'notes' && (
        <Modal title={'学习笔记 · ' + lesson.name} close={() => setModal('')}>
          <textarea
            autoFocus
            placeholder="记录本节的公式、观察或疑问…"
            value={notes[id] ?? ''}
            onChange={(e) => {
              const all = { ...notes, [id]: e.target.value }
              note(all)
              warn(!save('notes', all))
            }}
          />
          <small>{unsaved ? '浏览器未能保存本次更改' : '按课程分节，自动保存在当前浏览器'}</small>
        </Modal>
      )}
      {modal === 'help' && (
        <Modal title="使用帮助" close={() => setModal('')}>
          <h3>
            <BookOpen size={18} />
            学习路径
          </h3>
          <p>
            从目录任选一节，或从「坐标系与旋转」开始。调整参数后，对照实时计算和原理讲解，再完成随堂练习。点击「标记本节完成」记录进度。
          </p>
          <h3>
            <Mouse size={18} />
            操作视图
          </h3>
          <p>
            按住左键拖动旋转，右键拖动平移，滚轮缩放。触屏可单指旋转、双指缩放和平移。点击参数数值可以精确输入。正运动学中，选中滑杆可查看该关节的旋转轴。视角复位和参数重置相互独立。
          </p>
          <h3>
            <Keyboard size={18} />
            快捷键
          </h3>
          <p>
            ← / →　切换课程　　N　学习笔记
            <br />
            ?　使用帮助　　　 Esc　退出全屏或关闭弹窗
          </p>
          <small>笔记和进度仅保存在当前浏览器。</small>
        </Modal>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
