'use client'

import {
  dietaryNeedLabels,
  dietaryTagLabels,
  dietaryTags,
  replyProblems,
  type Answers,
  type DietaryTag,
  type replyState,
} from '@repo/core'
import { useEffect, useRef, useState } from 'react'
import { ErrorText, TextArea } from '../../ui'
import { Sprig } from '../sprig'

type Guest = Answers & { id: string; name: string }
interface Course {
  id: string
  name: string
  dishes: { id: string; name: string; description: string; tags: string[] }[]
}

interface Props {
  token: string
  version: number
  state: ReturnType<typeof replyState>
  replyBy: string | null
  coupleNames: string
  guests: Guest[]
  courses: Course[]
  /** Whether these guests get a meal. */
  fed: boolean
  hasReplied: boolean
}

export function ReplyForm(props: Props) {
  const { token, state, replyBy, coupleNames, courses } = props
  const [guests, setGuests] = useState(props.guests)
  const [version, setVersion] = useState(props.version)
  // Someone whose dish was withdrawn goes straight back to choosing.
  const [mode, setMode] = useState<'edit' | 'saved' | 'view'>(
    props.hasReplied && replyProblems(props.guests, courses).length === 0 ? 'view' : 'edit',
  )
  const [problems, setProblems] = useState<{ guestId?: string; message: string }[]>([])
  const [saving, setSaving] = useState(false)
  const result = useRef<HTMLHeadingElement>(null)
  const errors = useRef<HTMLDivElement>(null)

  // Moves keyboard and screen reader users to what just changed.
  useEffect(() => {
    if (mode === 'saved') result.current?.focus()
  }, [mode])
  useEffect(() => {
    if (problems.length > 0) errors.current?.focus()
  }, [problems])

  const change = (id: string, values: Partial<Answers>) =>
    setGuests((all) => all.map((guest) => (guest.id === id ? { ...guest, ...values } : guest)))

  if (state !== 'open') {
    return (
      <>
        <p>
          {state === 'finalised' ? 'Replies are closed, because the final numbers are with the venue.' : 'The last day to reply has passed.'}{' '}
          To change something, contact {coupleNames}.
        </p>
        <Summary guests={guests} courses={courses} />
      </>
    )
  }

  if (mode !== 'edit') {
    return (
      <>
        {mode === 'saved' && <Sprig className="mx-auto w-44" />}
        <h2 ref={result} tabIndex={-1} className="text-center text-3xl text-primary-text outline-none">
          {mode === 'saved' ? 'Thank you. Your reply is saved.' : 'Your reply'}
        </h2>
        <Summary guests={guests} courses={courses} />
        <p>
          You can change your reply {replyBy ? `until ${replyBy}` : 'until the wedding'}. Use this same link to come
          back.
        </p>
        <button type="button" className={main} onClick={() => setMode('edit')}>
          Change reply
        </button>
      </>
    )
  }

  async function submit() {
    const found = replyProblems(guests, courses)
    setProblems(found)
    if (found.length > 0) return

    setSaving(true)
    try {
      const answers = guests.map(({ id, rsvp, meals, dietaryTags, allergyText }) => {
        // Leaves out any dish that is no longer on offer.
        const offered = courses.flatMap(({ id: course, dishes }) =>
          dishes.some((dish) => dish.id === meals[course]) ? [[course, meals[course]]] : [],
        )
        return { id, rsvp, meals: Object.fromEntries(offered), dietaryTags, allergyText }
      })
      const response = await fetch('/api/replies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, version, guests: answers }),
      })
      const reply = (await response.json()) as { version: number; error: string }
      if (response.ok) {
        setVersion(reply.version)
        setMode('saved')
      } else {
        setProblems([{ message: reply.error }])
      }
    } catch {
      setProblems([{ message: 'There’s no connection. Your answers are still here, so try again in a moment.' }])
    }
    setSaving(false)
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <h2 className="text-center text-3xl text-primary-text">Will you join us?</h2>
      <p className="text-center">{replyBy ? `Please reply by ${replyBy}.` : 'Please reply below.'}</p>
      {guests.map((guest) => (
        <GuestFields
          key={guest.id}
          guest={guest}
          courses={courses}
          fed={props.fed}
          problems={problems.filter(({ guestId }) => guestId === guest.id).map(({ message }) => message)}
          onChange={(values) => change(guest.id, values)}
        />
      ))}
      {problems.length > 0 && (
        <div ref={errors} tabIndex={-1} role="alert" className="rounded-lg border border-error p-4 text-error outline-none">
          <h2 className="font-semibold">Your reply isn’t saved yet</h2>
          <ul className="list-disc pl-5">
            {problems.map(({ guestId, message }) => (
              <li key={message}>
                {guestId ? (
                  <a className="underline" href={`#guest-${guestId}`}>
                    {message}
                  </a>
                ) : (
                  message
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      <button className={main} disabled={saving}>
        {saving ? 'Saving…' : 'Send reply'}
      </button>
    </form>
  )
}

const main =
  'min-h-12 rounded-full bg-primary px-8 py-3 font-medium text-on-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text disabled:opacity-60'
const option =
  'flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border border-muted px-3 py-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-text has-checked:border-primary-text has-checked:ring-1 has-checked:ring-primary-text'
const mark = 'size-5 shrink-0 accent-(--brand-primary-text) outline-none'

function GuestFields({
  guest,
  courses,
  fed,
  problems,
  onChange,
}: {
  guest: Guest
  courses: Course[]
  fed: boolean
  problems: string[]
  onChange: (values: Partial<Answers>) => void
}) {
  const { id, name, rsvp, meals } = guest
  return (
    <section className="flex flex-col gap-5 rounded-3xl bg-surface p-5">
      <h2 id={`guest-${id}`} tabIndex={-1} className="text-center text-2xl break-words text-primary-text outline-none">
        {name}
      </h2>
      {problems.map((message) => (
        <ErrorText key={message}>{message}</ErrorText>
      ))}
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="mb-2 font-medium">Will {name} be there?</legend>
        {(['attending', 'declined'] as const).map((value) => (
          <label key={value} className={option}>
            <input
              type="radio"
              name={`rsvp-${id}`}
              className={mark}
              checked={rsvp === value}
              onChange={() => onChange({ rsvp: value })}
            />
            {value === 'attending' ? 'Yes' : 'No'}
          </label>
        ))}
      </fieldset>

      {rsvp === 'attending' && fed && (
        <>
          {courses.map((course) => (
            <fieldset key={course.id} className="flex flex-col gap-2">
              <legend className="mb-2 font-medium">
                {course.name} <span className="sr-only">for {name}</span>
              </legend>
              {course.dishes.map((dish) => (
                <label key={dish.id} className={option}>
                  <input
                    type="radio"
                    name={`${course.id}-${id}`}
                    className={mark}
                    checked={meals[course.id] === dish.id}
                    onChange={() => onChange({ meals: { ...meals, [course.id]: dish.id } })}
                  />
                  <span className="min-w-0">
                    {dish.name}
                    {dish.description && <span className="block text-sm text-muted">{dish.description}</span>}
                    {dish.tags.length > 0 && (
                      <span className="block text-sm text-muted">
                        {dish.tags.map((tag) => dietaryTagLabels[tag as DietaryTag] ?? tag).join(' · ')}
                      </span>
                    )}
                  </span>
                </label>
              ))}
            </fieldset>
          ))}
          <fieldset>
            <legend className="mb-2 font-medium">
              Dietary needs (optional) <span className="sr-only">for {name}</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {dietaryTags.map((tag) => (
                <label key={tag} className={option}>
                  <input
                    type="checkbox"
                    className={mark}
                    checked={guest.dietaryTags.includes(tag)}
                    onChange={(event) =>
                      onChange({
                        dietaryTags: dietaryTags.filter((each) =>
                          each === tag ? event.target.checked : guest.dietaryTags.includes(each),
                        ),
                      })
                    }
                  />
                  {dietaryNeedLabels[tag]}
                </label>
              ))}
            </div>
          </fieldset>
          <TextArea
            label={`Allergies for ${name} (optional)`}
            hint="The kitchen sees this exactly as you write it. The labels on dishes describe the recipe. They don’t promise that a dish is safe for an allergy."
            maxLength={500}
            value={guest.allergyText}
            onChange={(event) => onChange({ allergyText: event.target.value })}
          />
        </>
      )}
    </section>
  )
}

const replies = { pending: 'No reply yet', attending: 'Coming', declined: 'Not coming' }

function Summary({ guests, courses }: { guests: Guest[]; courses: Course[] }) {
  return (
    <ul aria-label="Replies" className="flex flex-col gap-3">
      {guests.map((guest) => {
        const dishes = courses.flatMap((course) => {
          const dish = course.dishes.find(({ id }) => id === guest.meals[course.id])
          return dish ? [{ course: course.name, dish: dish.name }] : []
        })
        return (
          <li key={guest.id} className="rounded-3xl bg-surface p-5">
            <p className="font-semibold">{guest.name}</p>
            <p>{replies[guest.rsvp]}</p>
            {guest.rsvp === 'attending' && (
              <>
                {dishes.map(({ course, dish }) => (
                  <p key={course}>
                    {course}: {dish}
                  </p>
                ))}
                {guest.dietaryTags.length > 0 && (
                  <p>Dietary needs: {guest.dietaryTags.map((tag) => dietaryNeedLabels[tag]).join(', ')}</p>
                )}
                {guest.allergyText.trim() !== '' && (
                  <p className="break-words whitespace-pre-wrap">Allergies: {guest.allergyText}</p>
                )}
              </>
            )}
          </li>
        )
      })}
    </ul>
  )
}
