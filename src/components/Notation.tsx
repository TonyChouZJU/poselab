import { useState, memo, useEffect, useRef } from 'react'
import { ArrowRight, Search } from 'lucide-react'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import { course, ids, type Id } from '../curriculum'
import { guides } from '../curriculum/guides'

export const MathBlock = memo(function MathBlock({ s }: { s: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current!
    const measure = () => {
      const wide = el.scrollWidth > el.clientWidth + 2
      el.classList.toggle('wide', wide)
      if (wide) {
        el.tabIndex = 0
        el.setAttribute('aria-label', '可横向滚动的公式')
      } else {
        el.removeAttribute('tabindex')
        el.removeAttribute('aria-label')
      }
    }
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    if (el.firstElementChild) observer.observe(el.firstElementChild)
    return () => observer.disconnect()
  }, [s])
  return (
    <div
      ref={ref}
      className="math"
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') e.stopPropagation()
      }}
      dangerouslySetInnerHTML={{
        __html: katex.renderToString(s, { displayMode: true, strict: 'error', throwOnError: true }),
      }}
    />
  )
})
export function Dictionary({ symbols }: { symbols: [string, string][] }) {
  return (
    <dl className="dictionary">
      {symbols.map(([term, meaning]) => (
        <div key={term}>
          <dt>
            <MathBlock s={term} />
          </dt>
          <dd>{meaning}</dd>
        </div>
      ))}
    </dl>
  )
}
const basics: [string, string][] = [
  [
    'x_i,\\ x_{t+1},\\ \\Delta x',
    '下标区分样本或时间。若当前位置是 3，下一步为 5，那么变化量 Δx 等于 2。',
  ],
  ['x=[x_1,x_2]^T', '向量把多个数排在一起。上标 T 表示转置，把这里的一行写成一列。'],
  [
    '[a,b][x,y]^T=ax+by',
    '矩阵乘向量时，让每一行与该列对应项相乘再相加。两项分别为 2×3 和 4×5 时，结果为 26。',
  ],
  ['\\|x\\|_2=\\sqrt{x_1^2+x_2^2}', '欧氏长度。向量 (3,4) 长度为 5。两个位置相减再取长度就是距离。'],
  ['A^{-1}A=I', 'I 是不改变输入的单位矩阵。逆矩阵用于撤销变换，只有可逆方阵才有普通逆。'],
  [
    '\\sin\\theta,\\ \\cos\\theta,\\ \\pi\\ \\mathrm{rad}=180^\\circ',
    '单位圆上转过 θ 角后，横坐标是余弦，纵坐标是正弦。计算三角函数前把角度乘以 π/180 转成弧度。',
  ],
  [
    '\\sum_{i=1}^3 i=6,\\quad\\prod_{i=1}^3 i=6',
    'Σ 表示依次相加，Π 表示依次相乘。这里分别为 1+2+3 和 1×2×3。矩阵相乘通常不能调换次序。',
  ],
  [
    '\\dot x=\\frac{dx}{dt},\\quad \\ddot x=\\frac{d^2x}{dt^2}',
    '位置对时间的一阶导数是瞬时速度，二阶导数是加速度。短时间内可用位移除以时间近似速度。',
  ],
  [
    '\\frac{\\partial L}{\\partial k},\\quad \\nabla L',
    '偏导数只改变参数 k，其他参数保持不变。梯度把各参数的偏导数组成一个向量，负梯度指向局部下降最快的方向。',
  ],
  [
    '\\hat x,\\quad \\bar x,\\quad x^*',
    '帽子常指估计值，横线常指平均值，星号常指最优值或示教标签。具体以每节的定义为准。',
  ],
  [
    '\\arg\\min_x f(x),\\quad\\min_x f(x)',
    '前者找让函数最小的输入，后者找最小的函数值。例如 (x−3)² 的最优输入是 3，最小值是 0。',
  ],
  [
    'P(A\\mid B),\\quad \\mathbb E[X]',
    '竖线右边给出已知条件。期望按每种结果的概率加权求平均，成功得 10 分、失败得 0 分，成功率 80% 时期望为 8 分。',
  ],
  [
    '\\operatorname{Var}(X)=\\mathbb E[(X-\\mathbb E X)^2]',
    '方差衡量围绕均值的波动，标准差是方差的平方根。测量值用毫米时，方差用平方毫米。',
  ],
  [
    '\\exp(x)=e^x,\\quad \\ln(e^x)=x',
    '指数将实数变为正数，自然对数是它的逆运算。对概率乘积取对数可以把连乘变为求和。',
  ],
  [
    '\\mathbf{1}[A],\\quad \\operatorname{clip}(x,l,h)',
    '指示函数在条件成立时等于 1，否则为 0。clip 把低于下界或超过上界的数截到最近边界。',
  ],
  [
    '1\\,\\mathrm m=1000\\,\\mathrm{mm},\\quad1\\,\\mathrm s=1000\\,\\mathrm{ms}',
    '先统一单位再代入。800 mm/s 乘 40 ms 必须算成 800×0.04=32 mm。',
  ],
]
export function Notation() {
  const [q, set] = useState('')
  const key = q.trim().toLowerCase()
  const filter = (entries: [string, string][], id?: Id) =>
    entries.filter((e) =>
      (e.join(' ') + (id ? course[id].name + ' ' + course[id].en : '')).toLowerCase().includes(key),
    )
  const common = filter(basics)
  const items = ids
    .map((id) => ({ id, entries: filter(guides[id].symbols, id) }))
    .filter((g) => g.entries.length)
  return (
    <div className="overview glossary">
      <h1>数学速查</h1>
      <p>先认识常用记号，再按课程查含义。同一个字母在不同模型中可以表示不同的量。</p>
      <label>
        <Search size={18} />
        <input
          type="search"
          placeholder="搜索符号、含义或课程，例如梯度、摩擦、VLA"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {!common.length && !items.length && <p>没有匹配的符号，请换一个关键词。</p>}
      {!!common.length && (
        <section className="block panel">
          <h2>常用记号与单位</h2>
          <Dictionary symbols={common} />
        </section>
      )}
      {items.map(({ id, entries }) => (
        <section key={id} className="block panel">
          <a href={'#' + id}>
            <h2>
              {course[id].name}
              <ArrowRight size={16} />
            </h2>
          </a>
          <Dictionary symbols={entries} />
        </section>
      ))}
    </div>
  )
}
