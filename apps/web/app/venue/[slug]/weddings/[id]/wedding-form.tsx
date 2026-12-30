'use client'

import { weddingSchema, type Wedding } from '@repo/core'
import { useState } from 'react'
import { Field, Select } from '../../../../ui'
import { SaveForm } from '../../save'

interface Choice {
  id: string
  name: string
}

export function WeddingForm(props: {
  venueId: string
  slug: string
  rooms: Choice[]
  menus: Choice[]
  wedding?: Wedding & { id: string }
}) {
  const { wedding } = props
  const [names, setNames] = useState(wedding?.coupleNames ?? '')
  const [date, setDate] = useState(wedding?.weddingDate ?? '')
  const [deadline, setDeadline] = useState(wedding?.rsvpDeadline ?? '')
  const [roomId, setRoomId] = useState(wedding?.roomId ?? '')
  const [menuId, setMenuId] = useState(wedding?.menuId ?? '')

  return (
    <SaveForm
      url={`/api/venues/${props.venueId}/weddings`}
      id={wedding?.id}
      schema={weddingSchema}
      read={() => ({
        coupleNames: names,
        weddingDate: date,
        rsvpDeadline: deadline || null,
        roomId: roomId || null,
        menuId: menuId || null,
      })}
      then={wedding ? undefined : (id) => `/venue/${props.slug}/weddings/${id}`}
      confirmText={() => 'The couple has already picked dishes from the current menu.'}
    >
      <Field
        label="Couple’s names"
        hint="Guests will see this, for example “Thandi & Marco”."
        value={names}
        onChange={(event) => setNames(event.target.value)}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
        <Field label="Wedding date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        <Field
          label="Last day for guests to reply"
          type="date"
          value={deadline}
          onChange={(event) => setDeadline(event.target.value)}
        />
        <Select label="Room" value={roomId} onChange={(event) => setRoomId(event.target.value)}>
          <option value="">Decide later</option>
          {props.rooms.map((room) => (
            <option key={room.id} value={room.id}>
              {room.name}
            </option>
          ))}
        </Select>
        <Select label="Menu" value={menuId} onChange={(event) => setMenuId(event.target.value)}>
          <option value="">Decide later</option>
          {props.menus.map((menu) => (
            <option key={menu.id} value={menu.id}>
              {menu.name}
            </option>
          ))}
        </Select>
      </div>
    </SaveForm>
  )
}
