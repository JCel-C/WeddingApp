import { brandTokens } from '@repo/brand'
import {
  daysUntil,
  formatPlainDate,
  hasVenueDetails,
  joinNames,
  mapLink,
  occasion,
  photosFor,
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
import { DoorArt } from './door-art'
import { Doors } from './doors'
import { Corner, FloraShapes, Spray, Wreath } from './flora'
import { Garden } from './garden'
import { Picture, type PictureName } from './pictures'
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
  /** Closed doors that open with a tap. Not for guests who come back after replying. */
  doors: boolean
  /** The reply. */
  children: ReactNode
}

const label = 'text-sm tracking-[0.18em] uppercase'
/** Everything arrives softly, one after the other. Not for people who ask for less movement. */
const after = (step: number) => ({ '--step': step }) as CSSProperties

/** The invitation a guest opens, in the venue's colours and font. */
export function Invitation({ brand, coupleNames, date, today, card, invitedTo, parts, venue, guests, calendar, doors, children }: Props) {
  const [first, second] = parts
  const programme = programmeFor(card, invitedTo)
  // Someone who goes only to a church doesn't need the venue's parking.
  const about = parts.some((part) => part.atVenue) ? venue : null
  const venueAddress = parts.some((part) => part.address === venue.address) ? '' : venue.address
  const names = twoNames(coupleNames)
  const longest = Math.max(...coupleNames.split(/\s+/).map((word) => word.length))
  const size = { fontSize: `min(4.5rem, ${Math.min(15, 125 / longest)}vw)`, '--brand-title-weight': '400' } as CSSProperties
  const days = daysUntil(date, today)

  const page = (
    <>
      <header className="relative flex min-h-svh flex-col overflow-hidden">
        {/* The arched top of the paper below lies over the foot of the picture. */}
        <div className="scene relative h-[clamp(13rem,calc(100svh-30rem),60svh)] shrink-0 overflow-hidden">
          {brand.coverPath ? (
            // Plain images, because they are already sized for this when uploaded.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={assetUrl(brand.coverPath)} alt="" className="size-full object-cover" />
          ) : (
            <Garden className="size-full" />
          )}
        </div>
        <div className="relative z-1 -mt-[7svh] flex grow flex-col items-center px-5 pt-7 pb-7 text-center">
          <div aria-hidden className="absolute -inset-x-[18%] inset-y-0 -z-1 rounded-t-[50%_9svh] bg-background" />
          <div className="arrive mb-2" style={after(1)}>
            {brand.logoPath ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={assetUrl(brand.logoPath)} alt={brand.name} className="max-h-12 max-w-36 object-contain" />
            ) : (
              <p className={`${label} break-words`}>{brand.name}</p>
            )}
          </div>
          <p className="arrive" style={after(2)}>
            The {occasion[invitedTo]} of
          </p>
          <h1 className="arrive my-2 leading-none break-words text-primary-text" style={{ ...size, ...after(3) }}>
            {names ? (
              <>
                <span className="block">{names[0]} </span>
                <span className="block text-[0.5em] italic">&amp; </span>
                <span className="block">{names[1]}</span>
              </>
            ) : (
              coupleNames
            )}
          </h1>
          <Spray className="arrive w-48 max-w-full" />
          <div className="arrive mt-2 flex flex-col gap-1" style={after(5)}>
            <p className={label}>{weekday(date)}</p>
            <p className="text-2xl">{formatPlainDate(date)}</p>
          </div>
          <a
            href="#reply"
            className="arrive mt-5 flex min-h-12 items-center rounded-full bg-primary px-10 text-on-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
            style={after(6)}
          >
            Reply
          </a>
        </div>
        <Corner className="arrive pointer-events-none absolute bottom-0 left-0 z-2 w-[min(30vw,11rem)]" />
        <Corner className="arrive pointer-events-none absolute right-0 bottom-0 z-2 w-[min(30vw,11rem)] -scale-x-100" />
      </header>

      <section aria-label="Message" className="px-4 py-12 text-center">
        <div className="appear relative mx-auto max-w-md bg-surface p-2 shadow-card">
          <Corner className="absolute -right-3 -top-3 w-28 rotate-180" />
          <Corner className="absolute -bottom-3 -left-3 w-28" />
          <div className="relative flex min-h-72 flex-col items-center justify-center gap-5 border border-accent px-5 py-24">
            {guests.length > 0 && <p className="max-w-full text-2xl break-words text-primary-text">Dear {joinNames(guests)}</p>}
            <p className="max-w-full text-lg leading-relaxed break-words whitespace-pre-line">
              {card.message || `You’re invited to our ${occasion[invitedTo]}.`}
            </p>
          </div>
        </div>
      </section>

      {days >= 0 && (
        <section aria-label="Countdown" className="px-4 pb-16">
          <div className="appear relative mx-auto flex aspect-square w-[min(82vw,21rem)] flex-col items-center justify-center text-center text-primary-text">
            <Wreath className="absolute inset-0 size-full" />
            {days > 1 ? (
              <p>
                <span className="block text-6xl leading-none tabular-nums">{days} </span>
                <span className="mt-2 block">days to go</span>
              </p>
            ) : (
              <p className="text-4xl">{days === 1 ? 'Tomorrow' : 'Today'}</p>
            )}
          </div>
        </section>
      )}

      {/* Links here take the colour of the text around them. */}
      <section
        aria-label="The day"
        className="relative overflow-hidden bg-primary px-6 pt-16 pb-44 text-center text-on-primary"
        style={{ '--brand-link': 'var(--brand-on-primary)' } as CSSProperties}
      >
        <div className="relative mx-auto flex max-w-md flex-col items-center gap-14">
          {parts.map((part) => {
            const name = second ? partNames[part.kind] : 'Where'
            const photos = photosFor(part).flatMap((kind) => brand[`${kind}Path`] ?? [])
            return (
              <Detail key={part.kind} name={name} picture={part.kind === 'reception' ? 'reception' : 'ceremony'} photos={photos}>
                {second && part.time && <p className="text-3xl">{part.time}</p>}
                {part === second && part.address === first?.address && part.atVenue === first.atVenue ? (
                  <p>At the same place</p>
                ) : (
                  <Place part={part} brand={brand} name={second ? partNames[part.kind] : null} />
                )}
              </Detail>
            )
          })}
          {first?.time && !second && (
            <Detail name="When" picture="programme">
              <p className="text-2xl break-words">{`${first.time} on ${weekday(date)}`}</p>
            </Detail>
          )}
          {card.dressCode && (
            <Detail name="What to wear" picture="dress">
              <p className="max-w-full text-2xl break-words">{card.dressCode}</p>
            </Detail>
          )}
          {programme.length > 0 && (
            <Detail name="Programme" picture={first?.time && !second ? undefined : 'programme'}>
              <ol className="flex w-full flex-col">
                {programme.map(({ time, title }, index) => (
                  <li key={index} className="group flex gap-4 text-left">
                    <time className="w-14 shrink-0 pb-7 text-right text-lg leading-6 tabular-nums">{time}</time>
                    {/* A flower for each line, on a stem that joins them. */}
                    <span aria-hidden className="relative flex w-6 shrink-0 justify-center">
                      <span className="absolute top-3 bottom-0 w-px bg-current opacity-50 group-last:hidden" />
                      <svg viewBox="-24 -24 48 48" className="relative size-6">
                        <use href="#flora-rose" />
                      </svg>
                    </span>
                    <span className="min-w-0 pb-7 text-lg leading-6 break-words">{title}</span>
                  </li>
                ))}
              </ol>
            </Detail>
          )}
          {card.note && (
            <Detail name="Good to know" picture="note">
              <p className="max-w-full leading-relaxed break-words whitespace-pre-line">{card.note}</p>
            </Detail>
          )}
          {calendar && (
            <a className={outlined} href={calendar}>
              Add to calendar
            </a>
          )}
        </div>
        <Corner className="absolute bottom-0 left-0 w-32" />
        <Corner className="absolute right-0 bottom-0 w-32 -scale-x-100" />
      </section>

      {about && hasVenueDetails({ ...about, address: venueAddress }) && (
        <section aria-label="The venue" className="bg-surface px-6 py-16">
          <div className="appear">
            <VenueAbout name={brand.name} details={about} address={venueAddress} />
          </div>
        </section>
      )}

      <section id="reply" aria-label="Reply" className="mx-auto flex max-w-md scroll-mt-4 flex-col gap-5 px-5 py-16">
        <Spray className="mx-auto w-52" />
        {children}
      </section>
    </>
  )
  return (
    <div style={brandStyle(brandTokens(brand))} className="invitation bg-background text-text">
      <FloraShapes />
      {doors ? (
        <Doors left={<DoorArt coupleNames={coupleNames} />} right={<DoorArt coupleNames={coupleNames} />}>
          {page}
        </Doors>
      ) : (
        page
      )}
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

interface DetailProps {
  name: string
  picture?: PictureName
  /** The venue's photos, which take the place of the picture. */
  photos?: string[]
  children: ReactNode
}

function Detail({ name, picture, photos = [], children }: DetailProps) {
  return (
    <div className="appear flex w-full flex-col items-center gap-3">
      {photos.length > 0 ? (
        <div className="mb-4 flex w-full justify-center gap-3">
          {photos.map((path) => (
            <div key={path} className={`relative rounded-t-full border border-current p-1.5 ${photos.length > 1 ? 'w-1/2' : 'w-3/5'}`}>
              {/* The heading says where this is. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={assetUrl(path)} alt="" className="aspect-3/4 w-full rounded-t-full object-cover" />
              <Spray className="absolute inset-x-0 -bottom-4 mx-auto w-4/5" />
            </div>
          ))}
        </div>
      ) : (
        picture && (
          <div className="mb-1 flex size-24 items-center justify-center rounded-full bg-surface ring-1 ring-current ring-offset-4 ring-offset-primary">
            <Picture name={picture} className="size-16" />
          </div>
        )
      )}
      <h2 className={label}>{name}</h2>
      {children}
    </div>
  )
}
