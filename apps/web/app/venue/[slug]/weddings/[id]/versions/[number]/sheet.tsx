import { formatPlainDate } from '@repo/core'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { PrintButton } from './print-button'
import type { Version } from './read-version'

/**
 * A page made for A4 paper. The browser repeats a table's head on every page, so
 * a loose page always says which wedding and version it belongs to.
 */
export function Sheet({ title, version, children }: { title: string; version: Version; children: ReactNode }) {
  const { snapshot, number, submittedAt, warning, base, venueName } = version
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={base} className="underline">
          Back to {snapshot.coupleNames}
        </Link>
        <PrintButton />
      </div>
      <table role="presentation" className="w-full table-fixed bg-surface">
        <thead>
          <tr>
            <td className="p-4 pb-3 print:p-0 print:pb-3">
              <header className="flex flex-col gap-0.5 border-b-2 border-text pb-2 [overflow-wrap:anywhere]">
                <h1 className="text-xl font-bold">
                  {title}: {snapshot.coupleNames}
                </h1>
                <p>
                  {formatPlainDate(snapshot.weddingDate)}, {venueName}
                  {snapshot.roomName && `, ${snapshot.roomName}`}
                </p>
                <p>
                  <strong>Version {number}</strong>, submitted {submittedAt}
                </p>
                {warning && <p className="border-2 border-text px-2 py-1 font-bold">{warning}</p>}
                <p className="font-bold">Confirm all allergies directly before service.</p>
              </header>
            </td>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="p-4 pt-0 align-top print:p-0 print:pr-px">{children}</td>
          </tr>
        </tbody>
      </table>
    </>
  )
}

export const heading = 'mb-2 mt-4 break-after-avoid text-lg font-semibold'
export const cell = 'border border-muted px-2 py-1 text-left align-top [overflow-wrap:anywhere]'
