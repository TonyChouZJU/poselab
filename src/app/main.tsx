import { isFoundation } from '../experiments/foundations'
import { studies } from '../curriculum/studies'
import { lessons } from '../curriculum/foundationSteps'
import { Home, Library } from './Overview'
import logo from './logo.svg?inline'
import { useState, useEffect, useRef, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ChevronDown,
  ChevronRight,
  LayoutDashboard,
  BookKey,
  Compass,
  LibraryBig,
  Search,
  ChevronsDownUp,
  ChevronsUpDown,
  CircleHelp,
  NotebookPen,
  PanelLeft,
  ArrowLeft,
  ArrowRight,
  X,
  BookOpen,
  Keyboard,
  Mouse,
} from 'lucide-react'
import { course, ids, chapters, initial, type Id } from '../curriculum'
import { Introduction } from '../components/Introduction'
import { Notation } from '../components/Notation'
import { guides } from '../curriculum/guides'
import { calculate } from '../experiments/readouts'
import { Learning } from '../components/Learning'
import '../styles/workbench.css'
import '../styles/academy.css'
import '../styles/reader.css'
import '../styles/diagrams.css'

const pages = {
  home: '课程总览',
  intro: '入门导读',
  notation: '数学速查',
  resources: '学习资料',
  notebook: '我的笔记',
}
const pageIcons = {
  home: LayoutDashboard,
  intro: Compass,
  notation: BookKey,
  resources: LibraryBig,
  notebook: NotebookPen,
}
type Page = keyof typeof pages
const interfaceLesson = (id: Id) => id === 'vla' || id === 'world' || id === 'calibration'
const anchor = (id: Id) => {
  const name = location.hash.slice(1)
  if (isFoundation(id) && ['theory', 'factors', 'python'].some((section) => name === id + '/' + section))
    return name
  if (interfaceLesson(id) && name === id + '/interfaces') return name
  if (
    id === 'calibration' &&
    ['calibration/theory', 'calibration/accuracy', 'calibration/opencv'].includes(name)
  )
    return name
}
const current = () =>
  ids.find((id) => location.hash === '#' + id || !!anchor(id)) ??
  (Object.keys(pages) as Page[]).find((i) => location.hash === '#' + i) ??
  'home'
const getId = (page: Id | Page): Id => (Object.hasOwn(pages, page) ? 'feedback' : (page as Id))
// Keep the storage namespace stable across the repository rename.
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
function labRecord(id: Id, values: number[]) {
  const input = course[id].params.map(([name, , , , unit = ''], i) => {
    const value = unit === 'branch' ? ['肘角为正', '肘角为负'][values[i]] : values[i] + unit
    return name + ' ' + value
  })
  const { label, data } = calculate(id, values)
  const output = data.map(([name, v, u = '']) => name + ' ' + v + u)
  return '【实验记录】\n' + input.join('，') + '\n' + label + '　' + output.join('，') + '\n'
}
const searchIndex = ids.map((id) => {
  const c = course[id]
  const title = [c.name, c.short, c.en, id].join(' ').toLowerCase()
  const topics = [
    c.desc,
    isFoundation(id)
      ? [
          studies[id].title,
          studies[id].description,
          ...studies[id].extras.map((p) => p[0]),
          ...lessons[id].steps.map((s) => s[0]),
        ].join(' ')
      : '',
    id === 'calibration' ? 'OpenCV PnP 眼在手上 眼在手外 棋盘格 亚像素 手腕噪声 样本数量 六自由度' : '',
    interfaceLesson(id) ? 'VLA WAM 手眼标定 OpenVLA DreamZero 世界动作模型' : '',
    guides[id].story,
    guides[id].title,
    ...guides[id].symbols.map((s) => s[1]),
    chapters[c.group],
    c.task,
    ...c.theory.map(([a, b]) => a + b),
    ...c.params.map(([a]) => a),
  ]
    .join(' ')
    .toLowerCase()
  return { id, title, topics }
})
function App() {
  const handeyeRecord = useRef('')
  const [route, select] = useState(current)
  const id = getId(route)
  const hub = Object.hasOwn(pages, route) ? (route as Page) : null
  const [query, search] = useState('')
  const term = query.trim().toLowerCase()
  const matches = searchIndex
    .filter((c) => c.title.includes(term) || c.topics.includes(term))
    .sort((a, b) => Number(b.title.includes(term)) - Number(a.title.includes(term)))
    .map((c) => c.id)
  const [values, update] = useState(() => initial(getId(current())))
  const lesson = course[id],
    index = ids.indexOf(id)
  const [hidden, fold] = useState<number[]>(() =>
    chapters.map((_, i) => i).filter((i) => hub || i !== lesson.group),
  )
  const [collapsed, collapse] = useState(false)
  const [mobile, open] = useState(false)
  const [modal, setModal] = useState('')
  const [notes, note] = useState<Record<string, string>>(() => stored('notes', {}))
  const [unsaved, warn] = useState(false)
  useEffect(() => {
    const key = anchor(id)
    if (!hub && key) document.getElementById(key)?.scrollIntoView({ block: 'start' })
  }, [id, hub])
  function writeNote(text: string) {
    const all = { ...notes, [id]: text }
    note(all)
    warn(!save('notes', all))
  }
  useEffect(() => {
    document.title = (hub ? pages[hub] : lesson.name) + ' · Embodied Lab'
    document.querySelector('nav a[aria-current]')?.scrollIntoView({ block: 'nearest' })
    function sync() {
      const target = current()
      select(target)
      const key = anchor(id)
      if (target === route && key) {
        document.getElementById(key)?.scrollIntoView({ block: 'start' })
        return
      }
      update(initial(getId(target)))
      setModal('')
      open(false)
      fold(
        chapters
          .map((_, i) => i)
          .filter((i) => Object.hasOwn(pages, target) || i !== course[getId(target)].group),
      )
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
      if (e.key === '/') {
        e.preventDefault()
        search('')
        setModal('search')
      }
      if (!hub && e.key === 'ArrowLeft' && index) location.hash = ids[index - 1]
      if (!hub && e.key === 'ArrowRight' && ids[index + 1]) location.hash = ids[index + 1]
      if (e.key === '?') setModal('help')
      if (!hub && e.key.toLowerCase() === 'n') setModal('notes')
    }
    window.addEventListener('hashchange', sync)
    window.addEventListener('keydown', keydown)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('keydown', keydown)
    }
  }, [route, index, modal, lesson])
  return (
    <div className={'shell' + (collapsed ? ' collapsed' : '') + (mobile ? ' drawer' : '')}>
      {mobile && <button aria-label="关闭目录" className="mask" onClick={() => open(false)} />}
      <aside>
        <div className="brand">
          <a href="#home" onClick={() => open(false)}>
            <img src={logo} alt="" />
            <span>
              Embodied <em>Lab</em>
            </span>
          </a>
          <button onClick={() => open(false)} aria-label="关闭">
            <X />
          </button>
        </div>
        <nav aria-label="课程目录">
          <div className="hubNav">
            {(Object.keys(pages) as Page[]).map((page) => {
              const Icon = pageIcons[page]
              return (
                <a
                  key={page}
                  href={'#' + page}
                  onClick={() => open(false)}
                  aria-current={hub === page ? 'page' : undefined}
                >
                  <Icon />
                  {pages[page]}
                </a>
              )
            })}
          </div>
          <div className="contentsHeading">
            课程目录
            <button
              title={hidden.length === chapters.length ? '展开全部' : '收起全部'}
              onClick={() => fold(hidden.length === chapters.length ? [] : chapters.map((_, i) => i))}
            >
              {hidden.length === chapters.length ? <ChevronsUpDown /> : <ChevronsDownUp />}
            </button>
          </div>
          {chapters.map((chapter, g) => (
            <div key={chapter} className="chapter">
              <button
                className={'chapterTitle' + (!hub && lesson.group === g ? ' current' : '')}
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
                        aria-current={!hub && id === i ? 'page' : undefined}
                        onClick={() => open(false)}
                      >
                        <l.icon size={17} />
                        {l.short ?? l.name}
                      </a>
                    )
                  })}
            </div>
          ))}
        </nav>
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
            {hub ? (
              <strong>{pages[hub]}</strong>
            ) : (
              <>
                <a href="#home">课程总览</a>
                <ChevronRight />
                <span>{chapters[lesson.group]}</span>
                <ChevronRight />
                <strong>{lesson.short ?? lesson.name}</strong>
              </>
            )}
          </div>
          <button
            className="lookup"
            aria-label="搜索课程"
            onClick={() => {
              search('')
              setModal('search')
            }}
          >
            <Search />
            <span>搜索课程</span>
            <kbd>/</kbd>
          </button>
          {!hub && (
            <button className="notes" aria-label="学习笔记" onClick={() => setModal('notes')}>
              <NotebookPen />
              学习笔记{notes[id] && <i />}
            </button>
          )}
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
            {hub === 'home' ? (
              <Home />
            ) : hub === 'intro' ? (
              <Introduction />
            ) : hub === 'notation' ? (
              <Notation />
            ) : hub ? (
              <Library reading={hub === 'resources'} notes={notes} />
            ) : (
              <>
                <header className="intro">
                  <div>
                    <h1>
                      {lesson.name}
                      <span>{lesson.en}</span>
                    </h1>
                    <p>
                      {guides[id].story}{' '}
                      {interfaceLesson(id) && (
                        <a className="toInterfaces" href={'#' + id + '/interfaces'}>
                          VLA 和 WAM 还要标定吗？↘
                        </a>
                      )}
                    </p>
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
                <Learning {...{ id, values, update, handeyeRecord }} />
                <footer>
                  <a href="#home">
                    <BookOpen size={16} />
                    课程总览
                  </a>
                  {index < ids.length - 1 && (
                    <a href={'#' + ids[index + 1]}>
                      下一节　{course[ids[index + 1]].name}
                      <ArrowRight size={17} />
                    </a>
                  )}
                </footer>
              </>
            )}
          </div>
        </main>
      </div>
      {modal === 'search' && (
        <Modal title="搜索课程" close={() => setModal('')}>
          <input
            className="searchBox"
            autoFocus
            placeholder="输入关键词，例如手眼、FK、VLA"
            value={query}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && matches.length) {
                location.hash = matches[0]
                setModal('')
              }
            }}
          />
          <div className="matchList">
            {matches.map((i) => {
              const Icon = course[i].icon
              return (
                <a href={'#' + i} key={i} onClick={() => setModal('')}>
                  <Icon size={16} />
                  {course[i].short ?? course[i].name}
                  <small>{chapters[course[i].group]}</small>
                </a>
              )
            })}
            {matches.length === 0 && <p>未找到相关课程，试试其他关键词。</p>}
          </div>
        </Modal>
      )}
      {modal === 'notes' && (
        <Modal title={'学习笔记 · ' + lesson.name} close={() => setModal('')}>
          <textarea
            autoFocus
            placeholder="记录本节的公式、观察或疑问…"
            value={notes[id] ?? ''}
            onChange={(e) => writeNote(e.target.value)}
            aria-label="本节笔记"
          />
          <button
            className="noteAction"
            onClick={() =>
              writeNote(
                (notes[id]?.trimEnd() ? notes[id].trimEnd() + '\n\n' : '') +
                  (id === 'calibration'
                    ? handeyeRecord.current + '\n双帧验证 · 眼在手上\n'
                    : isFoundation(id)
                      ? handeyeRecord.current + '\n页首实验\n'
                      : '') +
                  labRecord(id, values),
              )
            }
          >
            <NotebookPen size={15} />
            插入当前参数与结果
          </button>
          <small>{unsaved ? '浏览器未能保存本次更改' : '按课程分节，自动保存在当前浏览器'}</small>
        </Modal>
      )}
      {modal === 'help' && (
        <Modal title="使用帮助" close={() => setModal('')}>
          <h3>
            <BookOpen size={18} />
            阅读与实验
          </h3>
          <p>
            从目录进入课程。先观察实验，再结合符号表阅读公式推导。案例中的两组参数可以直接载入实验，代码示例可下载到本地复算。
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
            /　搜索课程　← →　切换课程　　N　学习笔记
            <br />
            ?　使用帮助　　　 Esc　退出全屏或关闭弹窗
          </p>
          <small>笔记仅保存在当前浏览器。可从「我的笔记」导出 Markdown 交给同伴复算。</small>
        </Modal>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
