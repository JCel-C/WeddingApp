import type { ComponentProps, ReactNode } from 'react'

export function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-3xl font-semibold">{title}</h1>
      {children}
    </main>
  )
}

export function Field({ label, hint, ...input }: { label: string; hint?: string } & ComponentProps<'input'>) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-medium">{label}</span>
      <input className="rounded-lg border border-muted bg-surface p-3" {...input} />
      {hint && <span className="text-sm text-muted">{hint}</span>}
    </label>
  )
}

export function Button(props: ComponentProps<'button'>) {
  return <button className="rounded-lg bg-text p-3 font-medium text-surface disabled:opacity-60" {...props} />
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-error">
      {children}
    </p>
  )
}
