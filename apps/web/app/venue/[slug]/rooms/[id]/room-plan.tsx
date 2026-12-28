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
}

/** Draws the room to scale from whatever has been typed so far. */
export function RoomPlan({ widthMm, lengthMm, obstacles }: Sketch) {
  if (!widthMm || !lengthMm) return <p className="text-muted">Enter the room’s size to see it drawn to scale.</p>
  const text = Math.max(widthMm, lengthMm) / 30

  return (
    <figure className="flex min-w-0 flex-col gap-2">
      <svg
        role="img"
        aria-label="Room plan, to scale"
        viewBox={`0 0 ${widthMm} ${lengthMm}`}
        className="max-h-[70dvh] w-full overflow-visible"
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
      </svg>
      <figcaption className="text-sm text-muted">Drawn to scale. The top wall is at the top.</figcaption>
    </figure>
  )
}
