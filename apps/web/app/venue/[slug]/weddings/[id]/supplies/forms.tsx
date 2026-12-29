'use client'

import {
  supplyOrderSchema,
  supplyStatusLabels,
  type SupplyCounts,
  type SupplyStatus,
  type WeddingSupply,
} from '@repo/core'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ErrorText, Field, PlainButton, Select } from '../../../../../ui'
import { Opens } from '../../../opens'
import { SaveForm, send } from '../../../save'
import { SupplyForm } from '../../../supply-form'

/** Starts empty again after each one, ready for the next. */
export function AddSupply({ url, counts }: { url: string; counts: SupplyCounts }) {
  const [added, setAdded] = useState(0)
  return (
    <>
      <SupplyForm
        key={added}
        url={url}
        counts={counts}
        request={async (data) => {
          const reply = await send('POST', url, { data })
          if (reply.ok) setAdded(added + 1)
          return reply
        }}
      />
      <p role="status" className="empty:hidden">
        {added > 0 && 'Added. It’s in the list above.'}
      </p>
    </>
  )
}

export function EditSupply({ url, supply, counts }: { url: string; supply: WeddingSupply; counts: SupplyCounts }) {
  return (
    <Opens label="Change" name={supply.name}>
      {(close) => (
        <SupplyForm
          url={url}
          supply={supply}
          counts={counts}
          request={async (data) => {
            const reply = await send('PUT', `${url}/${supply.id}`, { version: supply.version, data })
            if (reply.ok) close()
            return reply
          }}
        />
      )}
    </Opens>
  )
}

/** Offers the step that usually comes next. */
export function OrderSupply({ url, supply }: { url: string; supply: WeddingSupply }) {
  const [label, next]: [string, SupplyStatus] =
    supply.status === 'to_order'
      ? ['Mark as ordered', 'ordered']
      : supply.status === 'ordered' && supply.short === 0
        ? ['Mark as arrived', 'arrived']
        : ['Change order', supply.status]
  return (
    <Opens label={label} name={supply.name}>
      {(close) => <OrderForm url={`${url}/${supply.id}/order`} supply={supply} next={next} onSaved={close} />}
    </Opens>
  )
}

function OrderForm(props: { url: string; supply: WeddingSupply; next: SupplyStatus; onSaved: () => void }) {
  const { url, supply } = props
  const [status, setStatus] = useState(props.next)
  const [quantity, setQuantity] = useState(String(supply.ordered ?? (supply.needed || '')))
  return (
    <SaveForm
      url={url}
      schema={supplyOrderSchema}
      read={() => ({
        version: supply.version,
        status,
        orderedQuantity: status === 'to_order' ? null : /^\d+$/.test(quantity.trim()) ? Number(quantity) : 0,
      })}
      request={async (data) => {
        const reply = await send('PUT', url, data)
        if (reply.ok) props.onSaved()
        return reply
      }}
    >
      <p>This only keeps track. Nothing is sent to the supplier.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Where it stands" value={status} onChange={(event) => setStatus(event.target.value as SupplyStatus)}>
          {Object.entries(supplyStatusLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        {status !== 'to_order' && (
          <Field
            label="How many were ordered, in total"
            hint={`${supply.needed} needed now.`}
            inputMode="numeric"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
          />
        )}
      </div>
    </SaveForm>
  )
}

export function AddUsual({ url, names }: { url: string; names: string[] }) {
  const router = useRouter()
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string>()
  return (
    <div className="flex flex-col items-start gap-2">
      <p className="break-words">Not on this wedding’s list: {names.join(', ')}.</p>
      <PlainButton
        disabled={adding}
        onClick={async () => {
          setAdding(true)
          setError(undefined)
          const reply = await send('POST', `${url}/usual`)
          setAdding(false)
          if (reply.ok) router.refresh()
          else setError(reply.error)
        }}
      >
        Add {names.length === 1 ? 'it' : `all ${names.length}`}
      </PlainButton>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  )
}
