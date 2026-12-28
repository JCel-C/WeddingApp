'use client'

import { metresToMm, mmToMetres, roomSchema, type Obstacle, type Room } from '@repo/core'
import { useState } from 'react'
import { Card, Field, PlainButton } from '../../../../ui'
import { SaveForm } from '../../save'
import { RoomPlan } from './room-plan'

/** An obstacle as typed, in metres. */
interface Typed {
  key: string
  label: string
  x: string
  y: string
  width: string
  length: string
}

const asTyped = (obstacle: Obstacle): Typed => ({
  key: crypto.randomUUID(),
  label: obstacle.label,
  x: mmToMetres(obstacle.xMm),
  y: mmToMetres(obstacle.yMm),
  width: mmToMetres(obstacle.widthMm),
  length: mmToMetres(obstacle.lengthMm),
})

const fields = [
  ['x', 'From left wall (m)'],
  ['y', 'From top wall (m)'],
  ['width', 'Width (m)'],
  ['length', 'Length (m)'],
] as const

export function RoomForm(props: { venueId: string; slug: string; id?: string; version?: number; room?: Room }) {
  const { room } = props
  const [name, setName] = useState(room?.name ?? '')
  const [width, setWidth] = useState(room ? mmToMetres(room.widthMm) : '')
  const [length, setLength] = useState(room ? mmToMetres(room.lengthMm) : '')
  const [guests, setGuests] = useState(room ? String(room.maxSeatedGuests) : '')
  const [obstacles, setObstacles] = useState<Typed[]>(() => room?.obstacles.map(asTyped) ?? [])

  const read = () => ({
    name,
    widthMm: metresToMm(width),
    lengthMm: metresToMm(length),
    maxSeatedGuests: guests.trim() ? Number(guests) : null,
    obstacles: obstacles.map((obstacle) => ({
      label: obstacle.label,
      xMm: metresToMm(obstacle.x),
      yMm: metresToMm(obstacle.y),
      widthMm: metresToMm(obstacle.width),
      lengthMm: metresToMm(obstacle.length),
    })),
  })
  const change = (key: string, part: Partial<Typed>) =>
    setObstacles((all) => all.map((obstacle) => (obstacle.key === key ? { ...obstacle, ...part } : obstacle)))

  return (
    <SaveForm
      url={`/api/venues/${props.venueId}/rooms`}
      id={props.id}
      version={props.version}
      schema={roomSchema}
      read={read}
      then={() => `/venue/${props.slug}/rooms`}
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <Field label="Room name" value={name} onChange={(event) => setName(event.target.value)} />
          <div className="grid grid-cols-2 gap-4">
            <Field
              label="Room width (m)"
              inputMode="decimal"
              value={width}
              onChange={(event) => setWidth(event.target.value)}
            />
            <Field
              label="Room length (m)"
              inputMode="decimal"
              value={length}
              onChange={(event) => setLength(event.target.value)}
            />
          </div>
          <Field
            label="Most guests seated"
            inputMode="numeric"
            value={guests}
            onChange={(event) => setGuests(event.target.value)}
          />

          <h2 className="text-lg font-semibold">Doors, pillars and other obstacles</h2>
          <p className="text-sm text-muted">Tables can’t be placed on these. Leave space for doors to open.</p>
          {obstacles.map((obstacle, index) => (
            <Card key={obstacle.key}>
              <div role="group" aria-label={`Obstacle ${index + 1}`} className="flex flex-col gap-3">
                <Field
                  label="What is it?"
                  placeholder="Door, pillar, bar…"
                  value={obstacle.label}
                  onChange={(event) => change(obstacle.key, { label: event.target.value })}
                />
                <div className="grid grid-cols-2 gap-3">
                  {fields.map(([field, label]) => (
                    <Field
                      key={field}
                      label={label}
                      inputMode="decimal"
                      value={obstacle[field]}
                      onChange={(event) => change(obstacle.key, { [field]: event.target.value })}
                    />
                  ))}
                </div>
                <PlainButton onClick={() => setObstacles((all) => all.filter(({ key }) => key !== obstacle.key))}>
                  Remove {obstacle.label || 'obstacle'}
                </PlainButton>
              </div>
            </Card>
          ))}
          <PlainButton
            onClick={() =>
              setObstacles((all) => [
                ...all,
                { key: crypto.randomUUID(), label: '', x: '0', y: '0', width: '', length: '' },
              ])
            }
          >
            Add obstacle
          </PlainButton>
        </div>
        <RoomPlan {...read()} />
      </div>
    </SaveForm>
  )
}
