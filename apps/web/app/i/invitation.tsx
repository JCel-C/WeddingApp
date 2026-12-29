import { brandTokens } from '@repo/brand'
import {
  countdown,
  formatPlainDate,
  hasVenueDetails,
  joinNames,
  mapLink,
  occasion,
  programmeFor,
  twoNames,
  weekday,
  type DayPart,
  type InvitationCard,
  type InvitedTo,
  type VenueDetails,
} from '@repo/core'
import type { CSSProperties, ReactNode } from 'react'
import { brandStyle } from '../../lib/brand-style'
import { assetUrl } from '../../lib/images'
import type { VenueBrand } from '../branded'
import { Sprig } from './sprig'
import { VenueAbout } from './venue-about'

interface Props {
  brand: VenueBrand
  coupleNames: string
  date: string
  /** The plain date at the venue. */
  today: string
  card: InvitationCard
  invitedTo: InvitedTo
  /** When and where these guests should be. */
  parts: DayPart[]
  /** What the venue published about itself. */
  venue: VenueDetails
  /** The first name on each line of the household. */
  guests: string[]
  /** Where the calendar file is, or null in a preview. */
  calendar: string | null
  /** The reply. */
  children: ReactNode
}

const label = 'text-sm tracking-[0.18em] uppercase'
/** Everything arrives softly, one after the other. Not for people who ask for less movement. */
const after = (step: number) => ({ '--step': step }) as CSSProperties

/** The invitation a guest opens, in the venue's colours and font. */
export function Invitation({ brand, coupleNames, date, today, card, invitedTo, parts, venue, guests, calendar, children }: Props) {
  const [first, second] = parts
  const programme = programmeFor(card, invitedTo)
  // Someone who goes only to a church doesn't need the venue's parking.
  const about = parts.some((part) => part.atVenue) ? venue : null
  const venueAddress = parts.some((part) => part.address === venue.address) ? '' : venue.address
  const names = twoNames(coupleNames)
  const longest = Math.max(...coupleNames.split(/\s+/).map((word) => word.length))
  const size = { fontSize: `min(4.75rem, ${Math.min(17, 125 / longest)}vw)`, '--brand-title-weight': '400' } as CSSProperties
  const day = [
    ...(first?.time && !second ? [{ name: 'When', value: `${first.time} on ${weekday(date)}` }] : []),
    ...(card.dressCode ? [{ name: 'What to wear', value: card.dressCode }] : []),
  ]

  return (
    <div style={brandStyle(brandTokens(brand))} className="bg-background text-text">
      <header className="mx-auto flex min-h-svh max-w-lg flex-col items-center gap-6 p-5 text-center sm:py-10">
        <div className="arrive" style={after(0)}>
          {brand.logoPath ? (
            // Plain images, because they are already sized for this when uploaded.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={assetUrl(brand.logoPath)} alt={brand.name} className="max-h-16 max-w-40 object-contain" />
          ) : (
            <p className={`${label} break-words`}>{brand.name}</p>
          )}
        </div>
        <div className="flex w-full grow flex-col rounded-t-full border border-accent p-1.5">
          <div className="flex grow flex-col items-center overflow-hidden rounded-t-full border border-accent pb-10">
            {brand.coverPath ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={assetUrl(brand.coverPath)} alt="" className="arrive mb-6 h-[30svh] w-full object-cover" style={after(1)} />
            ) : (
              <div className="h-[16svh] min-h-24" />
            )}
            <div className="flex w-full grow flex-col items-center justify-center gap-5 px-4">
              <p className="arrive" style={after(1)}>
                The {occasion[invitedTo]} of
              </p>
              <h1 className="arrive leading-[1.05] break-words text-primary-text" style={{ ...size, ...after(2) }}>
                {names ? (
                  <>
                    <span className="block">{names[0]} </span>
                    <span className="my-1 block text-[0.55em] italic">&amp; </span>
                    <span className="block">{names[1]}</span>
                  </>
                ) : (
                  coupleNames
                )}
              </h1>
              <Sprig className="arrive w-44" />
              <div className="arrive flex flex-col gap-2" style={after(4)}>
                <p className={label}>{weekday(date)}</p>
                <p className="text-2xl">{formatPlainDate(date)}</p>
                {date >= today && <p className="text-muted">{countdown(date, today)}</p>}
              </div>
            </div>
          </div>
        </div>
        <a
          href="#reply"
          className="arrive flex min-h-12 items-center rounded-full bg-primary px-10 text-on-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
          style={after(5)}
        >
          Reply
        </a>
      </header>

      <section aria-label="Message" className="bg-surface px-6 py-16 text-center">
        <div className="appear mx-auto flex max-w-md flex-col items-center gap-6">
          {guests.length > 0 && <p className="text-2xl break-words text-primary-text">Dear {joinNames(guests)}</p>}
          <p className="text-lg leading-relaxed break-words whitespace-pre-line">
            {card.message || `You’re invited to our ${occasion[invitedTo]}.`}
          </p>
          <Sprig className="w-28" />
        </div>
      </section>

      {/* Links here take the colour of the text around them. */}
      <section
        aria-label="The day"
        className="bg-primary px-6 py-16 text-center text-on-primary"
        style={{ '--brand-link': 'var(--brand-on-primary)' } as CSSProperties}
      >
        <div className="appear mx-auto flex max-w-md flex-col items-center gap-10">
          {parts.map((part) => (
            <Detail key={part.kind} name={second ? partNames[part.kind] : 'Where'}>
              {second && part.time && <p className="text-3xl">{part.time}</p>}
              {part === second && part.address === first?.address && part.atVenue === first.atVenue ? (
                <p>At the same place</p>
              ) : (
                <Place part={part} brand={brand} name={second ? partNames[part.kind] : null} />
              )}
            </Detail>
          ))}
          {day.map(({ name, value }) => (
            <Detail key={name} name={name}>
              <p className="text-2xl break-words">{value}</p>
            </Detail>
          ))}
          {programme.length > 0 && (
            <Detail name="Programme">
              <ol className="flex w-full flex-col">
                {programme.map(({ time, title }, index) => (
                  <li key={index} className="flex gap-5 border-t border-current/30 py-3 text-left first:border-0">
                    <time className="shrink-0 tabular-nums">{time}</time>
                    <span className="min-w-0 break-words">{title}</span>
                  </li>
                ))}
              </ol>
            </Detail>
          )}
          {card.note && (
            <Detail name="Good to know">
              <p className="leading-relaxed break-words whitespace-pre-line">{card.note}</p>
            </Detail>
          )}
          {calendar && (
            <a className={outlined} href={calendar}>
              Add to calendar
            </a>
          )}
        </div>
      </section>

      {about && hasVenueDetails({ ...about, address: venueAddress }) && (
        <section aria-label="The venue" className="bg-surface px-6 py-16">
          <div className="appear">
            <VenueAbout name={brand.name} details={about} address={venueAddress} />
          </div>
        </section>
      )}

      <section id="reply" aria-label="Reply" className="mx-auto flex max-w-md scroll-mt-4 flex-col gap-5 px-5 py-16">
        {children}
      </section>
    </div>
  )
}

const outlined =
  'inline-flex min-h-12 items-center rounded-full border border-current px-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current'

const partNames = { wedding: 'Where', ceremony: 'Ceremony', reception: 'Reception' }

function Place({ part, brand, name }: { part: DayPart; brand: VenueBrand; name: string | null }) {
  return (
    <>
      {part.atVenue && <p className="text-2xl break-words">{brand.name}</p>}
      {part.address && (
        <>
          <p className="break-words whitespace-pre-line">{part.address}</p>
          <a
            className={outlined}
            href={mapLink(part.address)}
            target="_blank"
            rel="noreferrer"
            aria-label={name ? `Open in Maps: ${name}` : undefined}
          >
            Open in Maps
          </a>
        </>
      )}
      {part.atVenue && brand.welcomeText && <p className="break-words whitespace-pre-line">{brand.welcomeText}</p>}
    </>
  )
}

function Detail({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex w-full flex-col items-center gap-3">
      <h2 className={label}>{name}</h2>
      {children}
    </div>
  )
}
