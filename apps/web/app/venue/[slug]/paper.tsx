import Link from 'next/link'
import type { ReactNode } from 'react'
import { PrintButton } from './print-button'

interface PaperProps {
  title: string
  back: { href: string; label: string }
  /** The lines under the title. */
  head: ReactNode
  children: ReactNode
}

/**
 * A page made for A4 paper. The browser repeats a table's head on every page, so
 * a loose page always says what it belongs to.
 */
export function Paper({ title, back, head, children }: PaperProps) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={back.href} className="inline-flex min-h-11 items-center underline">
          {back.label}
        </Link>
        <PrintButton />
      </div>
      <table role="presentation" className="w-full table-fixed rounded-2xl bg-surface shadow-card print:shadow-none">
        <thead>
          <tr>
            <td className="p-4 pb-3 sm:px-8 sm:pt-8 print:p-0 print:pb-3">
              <header className="flex flex-col gap-0.5 border-b-2 border-text pb-2 [overflow-wrap:anywhere]">
                <h1 className="text-xl font-bold">{title}</h1>
                {head}
              </header>
            </td>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="p-4 pt-0 sm:px-8 sm:pb-8 align-top print:p-0 print:pr-px">{children}</td>
          </tr>
        </tbody>
      </table>
    </>
  )
}

export const heading = 'mb-2 mt-4 break-after-avoid text-lg font-semibold'
export const cell = 'border border-muted px-2 py-1 text-left align-top [overflow-wrap:anywhere]'
