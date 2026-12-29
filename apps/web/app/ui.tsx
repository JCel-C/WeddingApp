import type { ComponentProps, ReactNode } from 'react'
import { HouseLogo } from './house-logo'

const control = 'w-full rounded-lg border border-muted bg-surface p-3 text-text'

export function Screen({ title, logo = true, children }: { title: string; logo?: boolean; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      {logo && <HouseLogo />}
      <h1 className="text-3xl break-words">{title}</h1>
      {children}
    </main>
  )
}

function Labelled({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="font-medium">{label}</span>
      {children}
      {hint && <span className="text-sm text-muted">{hint}</span>}
    </label>
  )
}

type Labels = { label: string; hint?: string }

export function Field({ label, hint, ...input }: Labels & ComponentProps<'input'>) {
  return (
    <Labelled label={label} hint={hint}>
      <input className={control} {...input} />
    </Labelled>
  )
}

export function TextArea({ label, hint, ...area }: Labels & ComponentProps<'textarea'>) {
  return (
    <Labelled label={label} hint={hint}>
      <textarea className={control} rows={3} {...area} />
    </Labelled>
  )
}

export function Select({ label, hint, children, ...select }: Labels & ComponentProps<'select'>) {
  return (
    <Labelled label={label} hint={hint}>
      <select className={control} {...select}>
        {children}
      </select>
    </Labelled>
  )
}

export function Button(props: ComponentProps<'button'>) {
  return (
    <button className="rounded-lg bg-primary px-4 py-3 font-medium text-on-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text disabled:opacity-60" {...props} />
  )
}

export function PlainButton(props: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className="rounded-lg border border-muted px-3 py-2 text-sm disabled:opacity-60"
      {...props}
    />
  )
}

export function Card({ children }: { children: ReactNode }) {
  return <section className="flex flex-col gap-3 rounded-lg bg-surface p-4">{children}</section>
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-error">
      {children}
    </p>
  )
}
