import type { ReactNode } from 'react'

const [pale, leaf, dark, petal, edge] = ['var(--leaf-pale)', 'var(--leaf)', 'var(--leaf-dark)', 'var(--petal-dark)', 'var(--petal-edge)']
const line = { fill: 'none', stroke: dark, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

const Rose = ({ x, y, r = 4 }: { x: number; y: number; r?: number }) => (
  <>
    <circle cx={x} cy={y} r={r} fill={petal} stroke={edge} />
    <path d={`M${x - r * 0.4} ${y}a${r * 0.4} ${r * 0.4} 0 1 1 ${r * 0.5} ${r * 0.4}`} fill="none" stroke={edge} strokeLinecap="round" />
  </>
)

/** Small drawings, 64 units across, that go with a heading and never replace it. */
const pictures = {
  ceremony: (
    <>
      <path d="M10 56H54" {...line} />
      <path d="M17 56V28a15 15 0 0 1 30 0V56" {...line} strokeWidth="3" stroke={leaf} />
      {[[17, 44], [16, 34], [18, 24], [24, 16], [32, 13], [40, 16], [46, 24], [48, 34], [47, 44]].map(([x, y], index) => (
        <Rose key={index} x={x!} y={y!} r={index % 2 ? 3 : 4} />
      ))}
      <path d="M32 47c-9-6-6-13-1-11l1 1 1-1c5-2 8 5-1 11Z" fill={edge} />
    </>
  ),
  reception: (
    <>
      {[-14, 14].map((lean) => (
        <g key={lean} transform={`translate(${32 + lean * 0.75} 0) rotate(${-lean} 0 34)`}>
          <path d="M-6 13H6L5 30a5 5 0 0 1-10 0Z" fill={pale} />
          <path d="M-5.6 20H5.6L5 30a5 5 0 0 1-10 0Z" fill={petal} />
          <path d="M-6 13H6L5 30a5 5 0 0 1-10 0ZM0 35V53M-6 54H6" {...line} />
        </g>
      ))}
      <path d="M32 5v5M25 7l2 4M39 7l-2 4" {...line} stroke={edge} />
    </>
  ),
  dress: (
    <>
      <path d="M16 11c2-4 6-1 4 2l-1 2M9 20l10-5 10 5" {...line} stroke={edge} />
      <path d="M13 19c2 5 10 5 12 0l1 14 6 22H6l6-22Z" fill={leaf} />
      <path d="M19 23c3 0 5-1 6-4l1 14 6 22H19Z" fill={dark} />
      <path d="M12 33H26" stroke={petal} strokeWidth="2.5" />
      <path d="M38 19l8-5 8 5 5 9-4 3V52H37V31l-4-3Z" fill={pale} />
      <path d="M46 14l8 5 5 9-4 3V52H46Z" fill={leaf} />
      <path d="M41 16l5 13 5-13-5-2Z" fill="#fff" />
      <path d="M46 19l-4-2v4ZM46 19l4-2v4Z" fill={dark} />
    </>
  ),
  programme: (
    <>
      <circle cx="32" cy="32" r="21" fill="#fff" stroke={leaf} strokeWidth="3" />
      <circle cx="32" cy="32" r="16" fill="none" stroke={pale} strokeWidth="1.5" />
      <path d="M32 21V32L40 36" {...line} strokeWidth="2.5" />
      <path d="M12 46c6-3 12 0 14 8-8 1-13-2-14-8ZM52 46c-6-3-12 0-14 8 8 1 13-2 14-8Z" fill={leaf} />
      <Rose x={32} y={53} r={6} />
    </>
  ),
  note: (
    <>
      <rect x="9" y="17" width="46" height="32" rx="2" fill={pale} />
      <path d="M9 47l18-15h10l18 15v2H9Z" fill={leaf} />
      <path d="M9 18L32 37 55 18Z" fill="#fff" stroke={leaf} strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="32" cy="35" r="7" fill={edge} />
      <path d="M32 39c-6-4-4-8-1-7l1 1 1-1c3-1 5 3-1 7Z" fill="#fff" />
    </>
  ),
  parking: (
    <>
      <rect x="30" y="8" width="4" height="48" rx="1" fill={dark} />
      <path d="M14 14H46l7 6-7 6H14Z" fill={leaf} />
      <path d="M50 30H20l-7 6 7 6H50Z" fill={pale} stroke={leaf} />
      <path d="M20 20H40M26 36H44" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      <path d="M22 56c2-6 8-6 10-1 2-5 8-5 10 1Z" fill={leaf} />
      <Rose x={32} y={53} />
    </>
  ),
  accessibility: (
    <>
      <path d="M32 54V24a11 11 0 0 1 22 0V54Z" fill={leaf} />
      <path d="M43 13a11 11 0 0 1 11 11V54H43Z" fill={dark} />
      <circle cx="39" cy="36" r="1.8" fill={petal} />
      <path d="M8 54L32 45V54Z" fill={pale} />
      <path d="M6 55H58M10 45L30 37M10 45V53M20 41V49" {...line} />
    </>
  ),
  stay: (
    <>
      <path d="M46 8a9 9 0 1 0 9 12A8 8 0 0 1 46 8Z" fill={petal} stroke={edge} />
      <path d="M14 32H44V55H14Z" fill={pale} />
      <path d="M8 34L29 15 50 34Z" fill={dark} />
      <path d="M25 55V45a4 4 0 0 1 8 0V55Z" fill={leaf} />
      <rect x="17" y="38" width="5" height="6" fill="#fff" />
      <rect x="36" y="38" width="5" height="6" fill="#fff" />
      <path d="M46 55c0-7 9-7 10 0Z" fill={leaf} />
      <Rose x={12} y={52} />
    </>
  ),
  rules: (
    <>
      <path d="M17 10H43a5 5 0 0 1 5 5V48H22V15a5 5 0 0 0-5-5Z" fill="#fff" stroke={leaf} strokeWidth="2" />
      <path d="M17 10a5 5 0 0 0-5 5v4H22V15a5 5 0 0 0-5-5Z" fill={leaf} />
      <path d="M22 48H54v2a5 5 0 0 1-5 5H27a5 5 0 0 1-5-5Z" fill={pale} stroke={leaf} strokeWidth="2" />
      <path d="M28 21H42M28 28H42M28 35H37" {...line} stroke={leaf} />
      <path d="M43 40l-5-3v7ZM43 40l5-3v7Z" fill={edge} />
    </>
  ),
} satisfies Record<string, ReactNode>
export type PictureName = keyof typeof pictures

export function Picture({ name, className = '' }: { name: PictureName; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 64 64" className={className}>
      {pictures[name]}
    </svg>
  )
}
