import { mapLink, venueContacts, venueParts, type VenueDetails } from '@repo/core'
import { Picture } from './pictures'

const link = 'py-2 break-words underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text'

/** What the venue published about itself, in its own look. The admin's preview shows the same. */
export function VenueAbout({ name, details, address }: { name: string; details: VenueDetails; address: string }) {
  const contacts = venueContacts(details)
  return (
    <div className="invitation mx-auto flex max-w-md flex-col gap-8">
      <h2 className="text-center text-3xl break-words text-primary-text">{name}</h2>
      {details.about && <p className="text-center leading-relaxed break-words whitespace-pre-line">{details.about}</p>}
      {(address || contacts.length > 0) && (
        <address className="flex flex-col items-center gap-1 text-center not-italic">
          {address && (
            <>
              <span className="break-words whitespace-pre-line">{address}</span>
              <a className={link} href={mapLink(address)} target="_blank" rel="noreferrer">
                Venue in Maps
              </a>
            </>
          )}
          {contacts.map(({ label, text, href }) => (
            <a
              key={label}
              className={`${link} max-w-full`}
              href={href}
              aria-label={`${label}: ${text}`}
              {...(label === 'Website' && { target: '_blank', rel: 'noreferrer' })}
            >
              {text}
            </a>
          ))}
        </address>
      )}
      {venueParts(details).length > 0 && (
        <div className="border-b border-line">
          {venueParts(details).map(({ name: part, title, text }) => (
            <details key={title} className="group border-t border-line">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg text-primary-text focus-visible:outline-2 focus-visible:outline-text [&::-webkit-details-marker]:hidden">
                <span className="flex min-w-0 items-center gap-3">
                  <Picture name={part} className="size-10 shrink-0" />
                  {title}
                </span>
                <span aria-hidden className="text-2xl leading-none transition-transform group-open:rotate-45 motion-reduce:transition-none">
                  +
                </span>
              </summary>
              <p className="pb-5 leading-relaxed break-words whitespace-pre-line">{text}</p>
            </details>
          ))}
        </div>
      )}
    </div>
  )
}
