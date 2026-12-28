import type { LayoutTable, TableType } from '@repo/core'

interface Sketch {
  widthMm: number | null
  lengthMm: number | null
  obstacles: {
    label: string
    xMm: number | null
    yMm: number | null
    widthMm: number | null
    lengthMm: number | null
  }[]
  /** The couple's tables, on a wedding's plan. */
  tables?: (LayoutTable & { type: TableType })[]
  /** Draws it at this scale on paper, such as 100 for 1:100. Otherwise it fills the width. */
  scale?: number
}

/** Splits a table's name over lines, in letters small enough to fit on the table. */
function tableText(label: string, type: TableType, room: { widthMm: number }, xMm: number, largest: number) {
  const words = label.replace(/^table\s+(?=\S)/i, '').split(/\s+/)
  // A letter is at most about 0.65 of its height wide.
  const longest = Math.max(...words.map((word) => word.length)) * 0.65
  const across = Math.min(type.widthMm, type.lengthMm) * (type.shape === 'round' ? 0.8 : 0.95)
  const size = Math.max(largest * 0.3, Math.min(largest, across / longest, across / (words.length * 1.1)))
  // A long name may be wider than its table, but never leaves the room.
  const half = Math.min((longest * size) / 2, room.widthMm / 2)
  return { words, size, x: Math.max(half, Math.min(room.widthMm - half, xMm)) - xMm }
}

/** Draws the room to scale from whatever has been typed so far. */
export function RoomPlan({ widthMm, lengthMm, obstacles, tables = [], scale }: Sketch) {
  if (!widthMm || !lengthMm) return <p className="text-muted">Enter the room’s size to see it drawn to scale.</p>
  const text = Math.max(widthMm, lengthMm) / 30

  return (
    <figure className="flex min-w-0 flex-col gap-2">
      <svg
        role="img"
        aria-label="Room plan, to scale"
        viewBox={`0 0 ${widthMm} ${lengthMm}`}
        className={scale ? 'block max-w-full overflow-visible' : 'max-h-[70dvh] w-full overflow-visible'}
        style={scale ? { width: `${widthMm / scale}mm` } : undefined}
      >
        {/* The walls are part of the drawing, so they stay to scale at any size. */}
        <rect
          data-testid="walls"
          width={widthMm}
          height={lengthMm}
          className="fill-surface stroke-text"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
        {obstacles.map((obstacle, index) =>
          obstacle.widthMm && obstacle.lengthMm && obstacle.xMm !== null && obstacle.yMm !== null ? (
            <g key={index}>
              <rect
                data-testid="obstacle"
                x={obstacle.xMm}
                y={obstacle.yMm}
                width={obstacle.widthMm}
                height={obstacle.lengthMm}
                className="fill-muted"
              />
              <text
                x={Math.min(obstacle.xMm, widthMm * 0.8)}
                y={obstacle.yMm > lengthMm / 2 ? obstacle.yMm - text / 2 : obstacle.yMm + obstacle.lengthMm + text}
                fontSize={text}
                className="fill-text"
              >
                {obstacle.label}
              </text>
            </g>
          ) : null,
        )}
        {tables.map(({ id, type, label, xMm, yMm, rotationDegrees }) => (
          <g key={id} transform={`translate(${xMm} ${yMm})`}>
            <rect
              data-testid={`table ${label}`}
              x={-type.widthMm / 2}
              y={-type.lengthMm / 2}
              width={type.widthMm}
              height={type.lengthMm}
              rx={type.shape === 'round' ? type.widthMm / 2 : 0}
              transform={`rotate(${rotationDegrees})`}
              className="fill-background stroke-text"
              strokeWidth={1.5}
              vectorEffect="non-scaling-stroke"
            />
            <TableText {...tableText(label, type, { widthMm }, xMm, text)} />
          </g>
        ))}
      </svg>
      <figcaption className="text-sm text-muted">
        {scale ? `Scale 1:${scale} when printed on A4 at 100%.` : 'Drawn to scale.'} The top wall is at the top.
      </figcaption>
    </figure>
  )
}

function TableText({ words, size, x }: { words: string[]; size: number; x: number }) {
  return (
    <text textAnchor="middle" dominantBaseline="central" fontSize={size} className="fill-text">
      {words.map((word, index) => (
        <tspan key={index} x={x} y={(index - (words.length - 1) / 2) * size * 1.1}>
          {word}
        </tspan>
      ))}
    </text>
  )
}
