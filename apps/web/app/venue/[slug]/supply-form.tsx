'use client'

import {
  describeAmount,
  quantityNeeded,
  supplyCategoryLabels,
  supplySchema,
  type Supply,
  type SupplyCategory,
  type SupplyCounts,
} from '@repo/core'
import { useState } from 'react'
import { Field, Select } from '../../ui'
import { SaveForm } from './save'

interface Props {
  /** Where the supply lives, without its own ID. */
  url: string
  supply?: Supply & { id: string; version: number }
  /** This wedding's numbers. Without them, the form shows an example. */
  counts?: SupplyCounts
  then?: string
  request?: Parameters<typeof SaveForm<typeof supplySchema>>[0]['request']
}

const example = { guests: 100, tables: 10 }
const number = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : null)

/** The same questions for the venue's usual list and for one wedding. */
export function SupplyForm({ url, supply, counts, then, request }: Props) {
  const [name, setName] = useState(supply?.name ?? '')
  const [category, setCategory] = useState<SupplyCategory>(supply?.category ?? 'furniture')
  const [basis, setBasis] = useState<Supply['basis']>(supply?.basis ?? 'guest')
  const [amount, setAmount] = useState(String(supply?.amount ?? 1))
  const [per, setPer] = useState(String(supply?.per ?? 1))
  const [spare, setSpare] = useState(String(supply?.sparePercent ?? 0))
  const [supplier, setSupplier] = useState(supply?.supplier ?? '')
  const [days, setDays] = useState(String(supply?.orderDaysBefore ?? 14))
  const read = () => ({
    name,
    category,
    basis,
    amount: number(amount),
    // Hidden for a fixed number, so what is left in them doesn't matter.
    per: basis === 'fixed' ? 1 : number(per),
    sparePercent: basis === 'fixed' ? 0 : number(spare),
    supplier,
    orderDaysBefore: number(days),
  })
  // The name may still be empty while the numbers already make sense.
  const typed = supplySchema.safeParse({ ...read(), name: 'x' })
  const based = counts ?? example
  const followed = basis === 'table' ? `${based.tables} tables` : `${based.guests} guests coming`

  return (
    <SaveForm
      url={url}
      id={supply?.id}
      version={supply?.version}
      schema={supplySchema}
      read={read}
      then={then === undefined ? undefined : () => then}
      request={request}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="What is it?" placeholder="Napkins" value={name} onChange={(event) => setName(event.target.value)} />
        <Select label="Category" value={category} onChange={(event) => setCategory(event.target.value as SupplyCategory)}>
          {Object.entries(supplyCategoryLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <Select label="The quantity follows" value={basis} onChange={(event) => setBasis(event.target.value as Supply['basis'])}>
          <option value="guest">The guests who are coming</option>
          <option value="table">The tables in the room plan</option>
          <option value="fixed">Nothing, it’s a fixed number</option>
        </Select>
        <Field label="How many" inputMode="numeric" value={amount} onChange={(event) => setAmount(event.target.value)} />
        {basis !== 'fixed' && (
          <>
            <Field
              label={basis === 'guest' ? 'For every how many guests' : 'For every how many tables'}
              hint={basis === 'guest' ? 'One bottle for 6 guests is 1, for every 6.' : undefined}
              inputMode="numeric"
              value={per}
              onChange={(event) => setPer(event.target.value)}
            />
            <Field
              label="Spare, in %"
              hint="For breakages and late guests."
              inputMode="numeric"
              value={spare}
              onChange={(event) => setSpare(event.target.value)}
            />
          </>
        )}
        <Field
          label="Supplier (optional)"
          hint="Only the name, or your own store."
          value={supplier}
          onChange={(event) => setSupplier(event.target.value)}
        />
        <Field
          label="Order how many days before the wedding"
          inputMode="numeric"
          value={days}
          onChange={(event) => setDays(event.target.value)}
        />
      </div>
      <p role="status" className="text-sm text-muted">
        {typed.success &&
          (basis === 'fixed'
            ? `${describeAmount(typed.data)}.`
            : `${describeAmount(typed.data)}. ${counts ? 'With' : 'For example, with'} ${followed}: ${quantityNeeded(typed.data, based)}.`)}
      </p>
    </SaveForm>
  )
}
