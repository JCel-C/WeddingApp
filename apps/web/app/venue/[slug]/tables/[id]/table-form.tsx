'use client'

import { metresToMm, mmToMetres, tableTypeSchema, type TableType } from '@repo/core'
import { useState } from 'react'
import { Field, Select } from '../../../../ui'
import { SaveForm } from '../../save'

export function TableForm(props: { venueId: string; slug: string; id?: string; table?: TableType }) {
  const { table } = props
  const [name, setName] = useState(table?.name ?? '')
  const [shape, setShape] = useState<TableType['shape']>(table?.shape ?? 'round')
  const [width, setWidth] = useState(table ? mmToMetres(table.widthMm) : '')
  const [length, setLength] = useState(table ? mmToMetres(table.lengthMm) : '')
  const [seats, setSeats] = useState(table ? String(table.seats) : '')
  const [quantity, setQuantity] = useState(table ? String(table.quantityOwned) : '')
  const round = shape === 'round'

  return (
    <SaveForm
      url={`/api/venues/${props.venueId}/table-types`}
      id={props.id}
      schema={tableTypeSchema}
      read={() => ({
        name,
        shape,
        widthMm: metresToMm(width),
        lengthMm: metresToMm(round ? width : length),
        seats: seats.trim() ? Number(seats) : null,
        quantityOwned: quantity.trim() ? Number(quantity) : null,
      })}
      then={() => `/venue/${props.slug}/tables`}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Table name"
          placeholder="Round of ten"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Select
          label="Shape"
          value={shape}
          onChange={(event) => setShape(event.target.value === 'round' ? 'round' : 'rectangular')}
        >
          <option value="round">Round</option>
          <option value="rectangular">Rectangular</option>
        </Select>
        <Field
          label={round ? 'Diameter (m)' : 'Table width (m)'}
          inputMode="decimal"
          value={width}
          onChange={(event) => setWidth(event.target.value)}
        />
        {!round && (
          <Field
            label="Table length (m)"
            inputMode="decimal"
            value={length}
            onChange={(event) => setLength(event.target.value)}
          />
        )}
        <Field
          label="Seats"
          inputMode="numeric"
          value={seats}
          onChange={(event) => setSeats(event.target.value)}
        />
        <Field
          label="How many you own"
          inputMode="numeric"
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
        />
      </div>
    </SaveForm>
  )
}
