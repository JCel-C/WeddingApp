/** Where each leaf grows from the stem, how it leans, and its size. */
const leaves = [
  [14, 10.5, -38, 0.8],
  [20, 11, 34, 0.8],
  [29, 11.4, -40, 0.95],
  [36, 11.7, 36, 0.95],
  [46, 12, -42, 1],
  [54, 12, 38, 0.9],
] as const

/** A fine drawing in the venue's accent colour. It says nothing, so screen readers skip it. */
export function Sprig({ className = '' }: { className?: string }) {
  const half = (
    <>
      <path d="M4 9 C 20 11, 44 12, 70 12" />
      <path d="M0 0 C 3 -4, 10 -5, 14 0 C 10 3, 3 3, 0 0" transform="translate(5 9) rotate(184) scale(.7)" />
      {leaves.map(([x, y, lean, size]) => (
        <path
          key={x}
          d="M0 0 C 3 -4, 10 -5, 14 0 C 10 3, 3 3, 0 0"
          transform={`translate(${x} ${y}) rotate(${180 + lean}) scale(${size})`}
        />
      ))}
    </>
  )
  return (
    <svg aria-hidden viewBox="-8 -2 176 28" fill="none" stroke="currentColor" strokeWidth="1" className={`text-accent ${className}`}>
      <g>{half}</g>
      <g transform="translate(160 0) scale(-1 1)">{half}</g>
      <circle cx="80" cy="12" r="2.5" />
    </svg>
  )
}
