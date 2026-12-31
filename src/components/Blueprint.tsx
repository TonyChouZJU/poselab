// Orthographic engineering sketches for the eight module covers.
import { steps } from '../experiments/signals'
export const accents = [
  '#4ad8ff',
  '#a49aff',
  '#50dec4',
  '#ffac66',
  '#55acff',
  '#c297ff',
  '#60dbe6',
  '#ff899e',
]
export function Blueprint({ i }: { i: number }) {
  const c = accents[i]
  const edges = 'M0 0L36 -18L72 0L36 19Z M0 0V40L36 60L72 40V0 M36 19V60'
  const cube = (
    <g>
      <path d={edges} fill={c} fillOpacity=".1" />
      <path strokeDasharray="3 3" strokeOpacity=".65" d="M0 40L36 22L72 40 M36 22V-18" />
    </g>
  )
  const lattice = [4, 6, 5, 3]
  const node = (l: number, n: number) => [l * 42 + 21, 54 + 15 * (n - (lattice[l] - 1) / 2)]
  const joints = [
    [35, 82],
    [63, 25],
    [114, 44],
    [129, 67],
  ]
  return (
    <svg
      viewBox="0 0 170 108"
      fill="none"
      stroke={c}
      strokeWidth="1.45"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <defs>
        <pattern id={'dot' + i} width="11" height="11" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r=".84" fill={c} fillOpacity=".22" stroke="none" />
        </pattern>
      </defs>
      <rect x="2" y="3" width="166" height="104" stroke="none" fill={'url(#dot' + i + ')'} />
      {i === 0 ? (
        <g>
          <g transform="translate(50 32)">{cube}</g>
          <path d="M86 54V3l-3 5m3-5 3 5M86 54L147 84l-7 0m7 0-4-6M86 54L24 84l6-1m-6 1 3-6" />
          <ellipse cx="86" cy="54" rx="68" ry="23" strokeDasharray="3 4" opacity=".58" />
          <path d="M125 27Q146 36 145 50l4-5m-4 5-5-4" />
        </g>
      ) : i === 1 ? (
        <g>
          <ellipse cx="36" cy="92" rx="26" ry="6" />
          <path d="M10 92V86Q36 77 62 86V92M121 73l-5 8 6 10m15-22 8 6-2 12m-25-12 21-7" />
          {joints.slice(1).map(([x, y], j) => (
            <g key={j}>
              <line x1={joints[j][0]} y1={joints[j][1]} x2={x} y2={y} strokeWidth={14 - j * 2} />
              <line
                x1={joints[j][0]}
                y1={joints[j][1]}
                x2={x}
                y2={y}
                strokeWidth={11 - j * 2}
                stroke="#232639"
              />
            </g>
          ))}
          {joints.map(([x, y], j) => (
            <g key={j}>
              <circle cx={x} cy={y} r={11 - j * 1.6} fill="#172031" />
              <circle cx={x} cy={y} r={6 - j} fill={c} fillOpacity=".3" />
            </g>
          ))}
          <path d="M34 35A28 28 0 0 1 85 10M94 52A20 20 0 0 0 122 63" strokeDasharray="3 4" />
        </g>
      ) : i === 2 ? (
        <g>
          <path
            d="M7 47l20-10 15 7v22l-20 11-15-8zm0 0 15 9 20-12m-20 12v21M42 46l13-5v30l-13-8"
            fill={c}
            fillOpacity=".15"
          />
          <path d="M55 53L129 9L159 27L159 89L129 99L55 59Z" fill={c} fillOpacity=".07" />
          <path d="M55 54L159 27M55 58L159 89M129 9V99" strokeDasharray="4 3" />
          {steps(96, (n) => (
            <circle
              key={n}
              cx={123 + Math.cos(n * 2.4) * Math.sqrt(n) * 2.6}
              cy={55 + Math.sin(n * 2.4) * Math.sqrt(n) * 3.1}
              r={1.2}
              stroke="none"
              fill={c}
              opacity={0.4 + (n % 5) / 8}
            />
          ))}
          <path d="M72 38l15 6v29l-15-6z" fill={c} fillOpacity=".2" />
        </g>
      ) : i === 3 ? (
        <g>
          <path d="M11 10V92H163M11 38H161" strokeDasharray="4 4" opacity=".65" />
          {steps(3, (k) => (
            <polyline
              key={k}
              points={steps(
                151,
                (t) =>
                  t + 11 + ',' + (38 + 50 * Math.exp(-t / (42 - k * 8)) * Math.cos(t / (9 + 2 * k))),
              ).join(' ')}
              strokeWidth={k ? 1.3 : 2.3}
              opacity={1 - k * 0.32}
            />
          ))}
          <circle cx="38" cy="11" r="3" fill={c} />
        </g>
      ) : i === 4 ? (
        <g>
          <path d="M10 75L74 27L162 52L101 101Z" fill={c} fillOpacity=".07" />
          {steps(6, (k) => (
            <path
              key={k}
              d={
                'M' +
                (10 + 10.7 * k) +
                ' ' +
                (75 - 8 * k) +
                'l91 26 M' +
                (10 + 15 * k) +
                ' ' +
                (75 + 4.3 * k) +
                'l64-48'
              }
              opacity=".3"
            />
          ))}
          <g transform="translate(58 34) scale(.56)" fill="#14253f">
            <path d={edges} fill="#16365a" />
            {cube}
          </g>
          <path d="M42 78L59 65Q64 60 85 67T117 66L145 43" stroke="#92dfff" strokeWidth="2.6" />
          <circle cx="42" cy="78" r="4" fill={c} />
          <circle cx="145" cy="43" r="4" fill={c} />
          <path d="M42 78Q60 -40 145 43" strokeDasharray="4 4" />
        </g>
      ) : i === 5 ? (
        <g>
          {lattice
            .slice(1)
            .map((count, l) =>
              steps(count, (n) =>
                steps(lattice[l], (j) => (
                  <line
                    key={l + '-' + n + '-' + j}
                    x1={node(l, j)[0]}
                    y1={node(l, j)[1]}
                    x2={node(l + 1, n)[0]}
                    y2={node(l + 1, n)[1]}
                    opacity=".31"
                    strokeWidth=".9"
                  />
                )),
              ),
            )}
          {lattice.map((count, l) =>
            steps(count, (n) => (
              <circle
                key={l + '-' + n}
                cx={node(l, n)[0]}
                cy={node(l, n)[1]}
                r="4"
                fill={(n + l) % 3 === 0 ? c : '#302642'}
              />
            )),
          )}
        </g>
      ) : i === 6 ? (
        <g transform="translate(85 54)">
          {steps(11, (n) => (
            <ellipse
              key={n}
              rx={42}
              ry={3 + n * 3.9}
              transform="rotate(-25)"
              strokeOpacity=".7"
              strokeWidth=".85"
            />
          ))}
          {steps(7, (n) => (
            <ellipse key={n} ry={42} rx={n * 6.9 + 1} transform="rotate(-25)" strokeWidth=".8" />
          ))}
          <ellipse rx="76" ry="18" transform="rotate(-18)" strokeWidth="2" />
          <circle cx="68" cy="-28" r="4" fill={c} />
          <circle r="42" fill={c} fillOpacity=".06" />
        </g>
      ) : (
        <g>
          <path d="M30 54H140M85 19V90M30 54L85 19L140 54L85 90Z" strokeDasharray="3 4" />
          <path d="M42 37Q48 15 67 18l-5-4m5 4-5 4M127 67Q119 90 103 90l5-4m-5 4 6 4" />
          {[
            [85, 18],
            [30, 54],
            [140, 54],
            [85, 90],
            [85, 54],
          ].map(([x, y], n) => (
            <g key={n}>
              <rect x={x - 13} y={y - 10} width="26" height="20" rx="5" fill="#362336" />
              <circle cx={x} cy={y} r={n === 4 ? 6 : 4} fill={c} fillOpacity={n === 4 ? 1 : 0.3} />
            </g>
          ))}
        </g>
      )}
    </svg>
  )
}
