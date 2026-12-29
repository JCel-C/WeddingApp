'use client'

import {
  cancelPaymentSchema,
  costSchema,
  formatRand,
  parseRand,
  paymentMethodLabels,
  paymentSchema,
  type CostItem,
  type PaymentMethod,
} from '@repo/core'
import { useState, type ReactNode } from 'react'
import { Field, PlainButton, Select } from '../../../../../ui'
import { SaveForm, send } from '../../../save'

/** Shows the amount as it was understood, so a slip with a comma is seen before it is saved. */
const understood = (text: string, times = 1) => {
  const cents = parseRand(text)
  return cents === null || times < 1 || !Number.isInteger(times) ? undefined : formatRand(cents * times)
}

/** A button that opens a form, and closes it again once it has saved. */
function Opens({ label, name, children }: { label: string; name: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false)
  if (!open) {
    return (
      <PlainButton aria-label={`${label}: ${name}`} onClick={() => setOpen(true)}>
        {label}
      </PlainButton>
    )
  }
  return (
    <section aria-label={`${label}: ${name}`} className="flex w-full flex-col items-stretch gap-3 rounded-lg border border-line p-4">
      <h3 className="font-semibold">{label}</h3>
      {children(() => setOpen(false))}
      <div>
        <PlainButton onClick={() => setOpen(false)}>Close</PlainButton>
      </div>
    </section>
  )
}

function CostForm({ url, cost, onSaved }: { url: string; cost?: CostItem; onSaved: () => void }) {
  const [description, setDescription] = useState(cost?.description ?? '')
  const [quantity, setQuantity] = useState(String(cost?.quantity ?? 1))
  const [price, setPrice] = useState(cost ? formatRand(cost.unitPriceCents) : '')
  const [dueDate, setDueDate] = useState(cost?.dueDate ?? '')
  const total = understood(price, Number(quantity))

  return (
    <SaveForm
      url={url}
      schema={costSchema}
      read={() => ({
        description,
        quantity: quantity.trim() === '' ? null : Number(quantity),
        unitPriceCents: parseRand(price),
        dueDate: dueDate || null,
      })}
      request={async (data) => {
        const reply = cost
          ? await send('PUT', `${url}/${cost.id}`, { version: cost.version, data })
          : await send('POST', url, { data })
        if (reply.ok) onSaved()
        return reply
      }}
    >
      <Field
        label="What is it for?"
        hint="For example “Venue hire” or “Deposit”."
        value={description}
        onChange={(event) => setDescription(event.target.value)}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="How many" inputMode="numeric" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
        <Field
          label="Price for each, in rand"
          inputMode="decimal"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
        />
        <Field
          label="Due date (optional)"
          type="date"
          value={dueDate}
          onChange={(event) => setDueDate(event.target.value)}
        />
      </div>
      <p role="status" className="text-sm text-muted">
        {total && `Total: ${total}`}
      </p>
    </SaveForm>
  )
}

/** Starts empty again after each cost, ready for the next. */
export function AddCost({ url }: { url: string }) {
  const [added, setAdded] = useState(0)
  return (
    <>
      <CostForm key={added} url={url} onSaved={() => setAdded(added + 1)} />
      <p role="status" className="empty:hidden">
        {added > 0 && 'Added. It’s in the list above.'}
      </p>
    </>
  )
}

export function EditCost({ url, cost }: { url: string; cost: CostItem }) {
  return (
    <Opens label="Change" name={cost.description}>
      {(close) => <CostForm url={url} cost={cost} onSaved={close} />}
    </Opens>
  )
}

interface PaymentProps {
  url: string
  description: string
  owed: number
  /** At the venue, not on this computer. */
  today: string
}

export function RecordPayment(props: PaymentProps) {
  return (
    <Opens label="Record a payment" name={props.description}>
      {(close) => <PaymentForm {...props} onSaved={close} />}
    </Opens>
  )
}

function PaymentForm({ url, owed, today, onSaved }: PaymentProps & { onSaved: () => void }) {
  // The same for every try, so a payment sent twice is recorded once.
  const [id] = useState(() => crypto.randomUUID())
  const [amount, setAmount] = useState(formatRand(owed))
  const [method, setMethod] = useState<PaymentMethod>('bank_transfer')
  const [paidOn, setPaidOn] = useState(today)
  const [reference, setReference] = useState('')

  return (
    <SaveForm
      url={url}
      schema={paymentSchema}
      read={() => ({ id, amountCents: parseRand(amount), method, paidOn, reference })}
      request={async (data) => {
        const reply = await send('POST', url, data)
        if (reply.ok) onSaved()
        return reply
      }}
    >
      <p>For money you already received. This doesn’t take a payment.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Amount, in rand"
          hint={understood(amount)}
          inputMode="decimal"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
        />
        <Field label="Date paid" type="date" max={today} value={paidOn} onChange={(event) => setPaidOn(event.target.value)} />
        <Select label="How it was paid" value={method} onChange={(event) => setMethod(event.target.value as PaymentMethod)}>
          {Object.entries(paymentMethodLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <Field
          label="Reference (optional)"
          hint="The couple sees this. Don’t put card or bank details here."
          value={reference}
          onChange={(event) => setReference(event.target.value)}
        />
      </div>
    </SaveForm>
  )
}

export function CancelPayment({ url, what }: { url: string; what: string }) {
  const [reason, setReason] = useState('')
  return (
    <Opens label="Cancel payment" name={what}>
      {(close) => (
        <SaveForm
          url={url}
          schema={cancelPaymentSchema}
          read={() => ({ reason })}
          request={async (data) => {
            const reply = await send('POST', url, data)
            if (reply.ok) close()
            return reply
          }}
        >
          <p>Use this if it was recorded by mistake. It stays in the list, but no longer counts. No money is moved.</p>
          <Field
            label="Why?"
            hint="The couple sees this."
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </SaveForm>
      )}
    </Opens>
  )
}
