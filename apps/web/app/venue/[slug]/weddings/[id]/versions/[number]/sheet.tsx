import { formatPlainDate } from '@repo/core'
import type { ReactNode } from 'react'
import { Paper } from '../../../../paper'
import type { Version } from './read-version'

/** A printed page about one submitted version, which it names at the top of every page. */
export function Sheet({ title, version, children }: { title: string; version: Version; children: ReactNode }) {
  const { snapshot, number, submittedAt, warning, base, venueName } = version
  return (
    <Paper
      title={`${title}: ${snapshot.coupleNames}`}
      back={{ href: base, label: `Back to ${snapshot.coupleNames}` }}
      head={
        <>
          <p>
            {formatPlainDate(snapshot.weddingDate)}, {venueName}
            {snapshot.roomName && `, ${snapshot.roomName}`}
          </p>
          <p>
            <strong>Version {number}</strong>, submitted {submittedAt}
          </p>
          {warning && <p className="border-2 border-text px-2 py-1 font-bold">{warning}</p>}
          <p className="font-bold">Confirm all allergies directly before service.</p>
        </>
      }
    >
      {children}
    </Paper>
  )
}

export { cell, heading } from '../../../../paper'
