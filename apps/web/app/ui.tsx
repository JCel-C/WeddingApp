import type { ComponentProps, ReactNode } from 'react'
import { HouseLogo } from './house-logo'

const control = 
  'w-full min-h-12 rounded-xl border border-control bg-surface px-3.5 py-2.5 text-text transition-colors hover:border-text focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-primary'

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
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="text-sm font-semibold">{label}</span>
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
    <button className="min-h-12 cursor-pointer rounded-xl bg-primary px-5 py-2.5 font-semibold text-on-primary shadow-card hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text disabled:cursor-default disabled:opacity-60" {...props} />
  )
}

export function PlainButton(props: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className="min-h-11 cursor-pointer rounded-xl border border-control bg-surface px-4 py-2 text-sm font-semibold transition-colors hover:border-primary hover:bg-tint disabled:cursor-default disabled:opacity-60"
      {...props}
    />
  )
}

export function Card({ children }: { children: ReactNode }) {
  return <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 shadow-card">{children}</section>
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-error">
      {children}
    </p>
  )
}
