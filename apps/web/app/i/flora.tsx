/*
 * Our own drawings for the invitation, cut as if from paper. Every colour comes
 * from the venue's two colours (see .flora in globals.css). They say nothing, so
 * screen readers skip them.
 */

/** A shape from FloraShapes: where it is, its size, and how far it is turned. */
type Piece = readonly [shape: 'rose' | 'bud' | 'leaf' | 'pale' | 'berry', x: number, y: number, size: number, turn: number]
interface Stem {
  path: string
  pieces: Piece[]
}

const round = (value: number) => Math.round(value * 10) / 10
const radians = (degrees: number) => (degrees * Math.PI) / 180

/** A curved stem with leaves on both sides that get smaller towards the tip. Angles are in degrees, and 0 points right. */
function stem(x: number, y: number, angle: number, length: number, bend: number, leaves: number, tip: 'bud' | 'leaf' | 'berry', size = 1): Stem {
  const steps = leaves * 2
  const points = [[x, y]]
  const pieces: Piece[] = []
  for (let step = 1; step <= steps; step++) {
    angle += bend / steps
    x += Math.cos(radians(angle)) * (length / steps)
    y += Math.sin(radians(angle)) * (length / steps)
    points.push([round(x), round(y)])
    if (step === steps) pieces.push([tip, round(x), round(y), size * (tip === 'leaf' ? 0.7 : 0.8), round(angle)])
    else {
      const side = step % 2 ? 1 : -1
      pieces.push([step % 3 ? 'leaf' : 'pale', round(x), round(y), round(size * (1.15 - (0.55 * step) / steps) * 10) / 10, round(angle + side * 48)])
    }
  }
  return { path: `M${points.map((point) => point.join(' ')).join('L')}`, pieces }
}

function Drawing({ stems, flowers = [] }: { stems: Stem[]; flowers?: readonly Piece[] }) {
  return (
    <>
      <path d={stems.map(({ path }) => path).join('')} fill="none" stroke="var(--leaf-dark)" strokeWidth="1.3" strokeLinejoin="round" />
      {[...stems.flatMap(({ pieces }) => pieces), ...flowers].map(([shape, x, y, size, turn], index) => (
        <use key={index} href={`#flora-${shape}`} transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`} />
      ))}
    </>
  )
}

const petal = 'M0 1C-7 -1 -13 -10 -9 -17C-7 -21 -3 -20 0 -18C3 -20 7 -21 9 -17C13 -10 7 -1 0 1Z'
const leaf = 'M0 0C5 -8 16 -9 25 0C16 9 5 8 0 0Z'
const ring = (count: number, size: number, from: number) =>
  Array.from({ length: count }, (_, index) => `rotate(${from + (360 / count) * index}) scale(${size})`)

/** The shapes that all the drawings use. Put it on the page once. */
export function FloraShapes() {
  const layers = [
    { turns: ring(6, 1.1, 0), fill: 'var(--petal-dark)' },
    { turns: ring(6, 0.95, 30), fill: 'var(--petal)' },
    { turns: ring(5, 0.72, 8), fill: 'var(--petal-dark)' },
    { turns: ring(5, 0.6, 44), fill: 'var(--petal-light)' },
    { turns: ring(4, 0.38, 12), fill: 'var(--petal)' },
  ]
  return (
    <svg aria-hidden width="0" height="0" className="absolute">
      <defs>
        <g id="flora-rose">
          {/* A shadow on the paper behind it. */}
          <circle cx="1.5" cy="3" r="19" fill="#000" opacity="0.1" />
          {layers.map(({ turns, fill }, layer) =>
            turns.map((turn) => <path key={layer + turn} d={petal} transform={turn} fill={fill} stroke="var(--petal-line)" strokeWidth="0.6" />),
          )}
          <path d="M-2.6 .6C-2.6 -3 2.8 -3 2.6 .4C2.4 3 -1.2 2.6 -.8 .4" fill="none" stroke="var(--petal-edge)" strokeWidth="1.1" strokeLinecap="round" />
        </g>
        <g id="flora-bud">
          <path d="M0 0C3 -8 13 -9 18 -3C16 -1 16 1 18 3C13 9 3 8 0 0Z" fill="var(--petal)" stroke="var(--petal-edge)" strokeWidth="0.7" />
          <path d="M3 -1C8 -6 14 -5 18 -3C13 -1 8 1 3 -1Z" fill="var(--petal-light)" />
          <path d="M-2 0C2 -7 8 -7 10 -6C6 -3 6 3 10 6C8 7 2 7 -2 0Z" fill="var(--leaf-dark)" />
        </g>
        <g id="flora-leaf">
          <path d={leaf} fill="var(--leaf)" />
          <path d="M0 0C5 8 16 9 25 0Z" fill="var(--leaf-dark)" />
        </g>
        <g id="flora-pale">
          <path d={leaf} fill="var(--leaf-pale)" />
          <path d="M0 0C5 8 16 9 25 0Z" fill="var(--leaf)" />
        </g>
        <g id="flora-berry">
          <circle cx="4" r="4" fill="var(--petal-edge)" />
          <circle cx="3" cy="-1.3" r="1.3" fill="var(--petal-light)" />
        </g>
      </defs>
    </svg>
  )
}

const corner = {
  stems: [
    stem(20, 222, -82, 205, 22, 9, 'bud', 1.05),
    stem(34, 224, -62, 150, 30, 7, 'berry'),
    stem(26, 226, -22, 165, -18, 8, 'bud', 1.05),
    stem(30, 214, -38, 118, -30, 5, 'leaf'),
    stem(8, 190, -66, 90, -40, 4, 'berry', 0.9),
    stem(80, 232, -28, 80, 40, 4, 'berry', 0.9),
  ],
  flowers: [
    ['rose', 26, 160, 0.95, 20], ['rose', 98, 214, 1, 50], ['rose', 70, 168, 0.72, 10], ['rose', 36, 206, 1.45, 0], ['rose', 142, 222, 0.66, 33], ['rose', 20, 112, 0.6, 5],
  ],
} as const satisfies { stems: Stem[]; flowers: readonly Piece[] }

/** Roses that grow from the bottom left corner. Turn it round with a class for the other corners. */
export function Corner({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 210 240" className={`flora ${className}`}>
      <Drawing {...corner} />
    </svg>
  )
}

const wreath = {
  stems: [stem(100, 186, 178, 268, 176, 15, 'bud', 0.82), stem(100, 186, 2, 268, -176, 15, 'bud', 0.82)],
  flowers: [
    ['pale', 62, 180, 1, 160], ['pale', 138, 180, 1, 20], ['rose', 72, 182, 0.72, 20], ['rose', 128, 182, 0.72, 40], ['rose', 100, 187, 1, 0],
    ['rose', 21, 72, 0.5, 0], ['rose', 179, 72, 0.5, 30],
  ],
} as const satisfies { stems: Stem[]; flowers: readonly Piece[] }

/** An open ring of leaves and roses, 200 units across, with room for words in the middle. */
export function Wreath({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 200 210" className={`flora ${className}`}>
      <Drawing {...wreath} />
    </svg>
  )
}

const spray = {
  stems: [
    stem(100, 30, 184, 92, 14, 6, 'bud', 0.7), stem(100, 30, -4, 92, -14, 6, 'bud', 0.7),
    stem(100, 30, 200, 56, 20, 4, 'berry', 0.6), stem(100, 30, -20, 56, -20, 4, 'berry', 0.6),
  ],
  flowers: [['rose', 82, 31, 0.52, 20], ['rose', 118, 31, 0.52, 40], ['rose', 100, 29, 0.78, 0]],
} as const satisfies { stems: Stem[]; flowers: readonly Piece[] }

/** A small arrangement that divides one part from the next. */
export function Spray({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 200 56" className={`flora ${className}`}>
      <Drawing {...spray} />
    </svg>
  )
}
