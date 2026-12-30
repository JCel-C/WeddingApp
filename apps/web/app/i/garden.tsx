/** One tall, narrow tree: where it stands, its height, and its colour. */
const trees = [
  [22, 236, 118], [52, 240, 92], [80, 238, 66], [378, 236, 118], [348, 240, 92], [320, 238, 66],
  // Only wide screens show these.
  [-40, 240, 96], [-120, 238, 124], [-160, 240, 84], [-260, 238, 110], [-400, 240, 90], [440, 240, 96], [520, 238, 124], [560, 240, 84], [660, 238, 110], [800, 240, 90],
] as const

const Tree = ({ x, y, height }: { x: number; y: number; height: number }) => {
  const width = height * 0.13
  const outline = `M${x} ${y - height}C${x + width * 1.3} ${y - height * 0.6} ${x + width * 1.3} ${y - height * 0.15} ${x} ${y}`
  return (
    <>
      <path d={`${outline}C${x - width * 1.3} ${y - height * 0.15} ${x - width * 1.3} ${y - height * 0.6} ${x} ${y - height}Z`} fill="var(--leaf)" />
      <path d={`${outline}Z`} fill="var(--leaf-dark)" />
    </>
  )
}

/** Roses along the arch, from its left foot over the top to its right foot. */
const roses = Array.from({ length: 23 }, (_, index) => {
  const at = index / 22
  const [x, y] =
    at < 0.25 ? [146, 262 - at * 4 * 92] : at > 0.75 ? [254, 170 + (at - 0.75) * 4 * 92] : [200 - Math.cos((at - 0.25) * 2 * Math.PI) * 54, 170 - Math.sin((at - 0.25) * 2 * Math.PI) * 54]
  return { x: Math.round(x! * 10) / 10, y: Math.round(y! * 10) / 10, size: [0.42, 0.3, 0.36][index % 3]!, turn: index * 47 }
})

/** A garden with a flowered arch, in the venue's colours, for a venue without a photo. */
export function Garden({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 400 340" preserveAspectRatio="xMidYMax meet" className={`flora ${className}`}>
      <linearGradient id="garden-sky" x2="0" y2="1">
        <stop stopColor="var(--sky-high)" />
        <stop offset="0.7" stopColor="var(--sky-low)" />
      </linearGradient>
      <path fill="url(#garden-sky)" d="M-900 -300H1300V340H-900Z" />
      <circle cx="200" cy="150" r="78" fill="#fff" opacity="0.35" />
      <circle cx="200" cy="150" r="50" fill="#fff" opacity="0.5" />
      <path d="M-900 180C-700 130 -480 200 -260 172C-120 154 -60 130 40 140C120 148 170 178 250 160C330 142 380 128 480 146C640 176 900 130 1300 170V340H-900Z" fill="var(--hill-far)" />
      <path d="M-900 200C-600 230 -300 180 -80 194C40 202 120 214 210 206C300 198 380 186 480 194C700 212 1000 180 1300 206V340H-900Z" fill="var(--hill-near)" />
      {trees.map(([x, y, height]) => (
        <Tree key={x} x={x} y={y} height={height} />
      ))}
      <path d="M-900 240C-300 228 700 228 1300 240V340H-900Z" fill="var(--leaf-pale)" />
      {/* The path, wider where it is nearer. */}
      <path d="M178 262C176 288 150 316 118 340H282C250 316 224 288 222 262Z" fill="var(--petal-light)" />
      {[0, 1, 2].map((row) => (
        <g key={row}>
          <rect x={-900} y={252 + row * 28} width={1040 - row * 30} height={16 + row * 5} rx={8 + row * 2} fill="var(--leaf)" />
          <rect x={260 + row * 30} y={252 + row * 28} width={1000} height={16 + row * 5} rx={8 + row * 2} fill="var(--leaf)" />
          <rect x={-900} y={260 + row * 28} width={1040 - row * 30} height={12 + row * 5} rx={6 + row * 2} fill="var(--leaf-dark)" />
          <rect x={260 + row * 30} y={260 + row * 28} width={1000} height={12 + row * 5} rx={6 + row * 2} fill="var(--leaf-dark)" />
        </g>
      ))}
      <path d="M146 266V170A54 54 0 0 1 254 170V266" fill="none" stroke="var(--petal-light)" strokeWidth="7" />
      <path d="M146 266V170A54 54 0 0 1 254 170V266" fill="none" stroke="var(--petal-edge)" strokeWidth="1" />
      {roses.map(({ x, y, size, turn }, index) => (
        <g key={index}>
          <use href="#flora-leaf" transform={`translate(${x} ${y}) rotate(${turn}) scale(${size * 1.4})`} />
          <use href="#flora-pale" transform={`translate(${x} ${y}) rotate(${turn + 150}) scale(${size * 1.4})`} />
          <use href="#flora-rose" transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`} />
        </g>
      ))}
    </svg>
  )
}
