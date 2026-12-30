'use client'

import { dietaryTagLabels, dietaryTags, menuSchema, type Menu } from '@repo/core'
import { useState } from 'react'
import { Card, Field, PlainButton, TextArea } from '../../../../ui'
import { SaveForm } from '../../save'

type Course = Omit<Menu['courses'][number], 'items'> & { key: string; items: Item[] }
type Item = Menu['courses'][number]['items'][number] & { key: string }

const newItem = (): Item => ({ key: crypto.randomUUID(), name: '', description: '', dietaryTags: [] })
const newCourse = (): Course => ({ key: crypto.randomUUID(), name: '', items: [newItem()] })

export function MenuForm(props: { venueId: string; slug: string; id?: string; version?: number; menu?: Menu }) {
  const [name, setName] = useState(props.menu?.name ?? '')
  const [courses, setCourses] = useState<Course[]>(
    () =>
      props.menu?.courses.map((course) => ({
        ...course,
        key: crypto.randomUUID(),
        items: course.items.map((item) => ({ ...item, key: crypto.randomUUID() })),
      })) ?? [newCourse()],
  )

  const changeCourse = (key: string, change: (course: Course) => Course) =>
    setCourses((all) => all.map((course) => (course.key === key ? change(course) : course)))
  const changeItem = (courseKey: string, key: string, part: Partial<Item>) =>
    changeCourse(courseKey, (course) => ({
      ...course,
      items: course.items.map((item) => (item.key === key ? { ...item, ...part } : item)),
    }))
  const moveUp = (index: number) => setCourses((all) => all.toSpliced(index - 1, 2, all[index]!, all[index - 1]!))

  return (
    <SaveForm
      url={`/api/venues/${props.venueId}/menus`}
      id={props.id}
      version={props.version}
      schema={menuSchema}
      read={() => ({ name, courses })}
      then={() => `/venue/${props.slug}/menus`}
      confirmText={({ weddings }) =>
        `${weddings === 1 ? 'A couple offers' : `${weddings} couples offer`} a dish you’re removing.`
      }
    >
      <Card>
        <Field label="Menu name" value={name} onChange={(event) => setName(event.target.value)} />
        <p className="text-sm text-muted">
          Dietary tags describe the recipe. They don’t promise that a dish is safe for someone with an allergy.
        </p>
      </Card>
      {courses.map((course, index) => (
        <Card key={course.key}>
          <div role="group" aria-label={`Course ${index + 1}`} className="flex flex-col gap-4">
            <Field
              label="Course name"
              placeholder="Starter"
              value={course.name}
              onChange={(event) => changeCourse(course.key, (old) => ({ ...old, name: event.target.value }))}
            />
            {course.items.map((item, itemIndex) => (
              <div
                key={item.key}
                role="group"
                aria-label={`Dish ${itemIndex + 1}`}
                className="flex flex-col gap-4 rounded-xl bg-background p-4 sm:p-5"
              >
                <Field
                  label="Dish name"
                  value={item.name}
                  onChange={(event) => changeItem(course.key, item.key, { name: event.target.value })}
                />
                <TextArea
                  label="Description (optional)"
                  rows={2}
                  value={item.description}
                  onChange={(event) => changeItem(course.key, item.key, { description: event.target.value })}
                />
                <fieldset className="flex flex-wrap gap-2">
                  <legend className="mb-2 text-sm font-semibold">Dietary tags</legend>
                  {dietaryTags.map((tag) => (
                    <label
                      key={tag}
                      className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-control bg-surface px-4 text-sm has-checked:border-primary has-checked:bg-tint has-checked:font-semibold"
                    >
                      <input
                        type="checkbox"
                        className="size-4.5 accent-primary"
                        checked={item.dietaryTags.includes(tag)}
                        onChange={(event) =>
                          changeItem(course.key, item.key, {
                            dietaryTags: event.target.checked
                              ? [...item.dietaryTags, tag]
                              : item.dietaryTags.filter((other) => other !== tag),
                          })
                        }
                      />
                      {dietaryTagLabels[tag]}
                    </label>
                  ))}
                </fieldset>
                <PlainButton
                  onClick={() =>
                    changeCourse(course.key, (old) => ({
                      ...old,
                      items: old.items.filter(({ key }) => key !== item.key),
                    }))
                  }
                >
                  Remove {item.name || 'dish'}
                </PlainButton>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <PlainButton
                onClick={() => changeCourse(course.key, (old) => ({ ...old, items: [...old.items, newItem()] }))}
              >
                Add dish
              </PlainButton>
              {index > 0 && <PlainButton onClick={() => moveUp(index)}>Move {course.name || 'course'} up</PlainButton>}
              <PlainButton onClick={() => setCourses((all) => all.filter(({ key }) => key !== course.key))}>
                Remove {course.name || 'course'}
              </PlainButton>
            </div>
          </div>
        </Card>
      ))}
      <PlainButton onClick={() => setCourses((all) => [...all, newCourse()])}>Add course</PlainButton>
    </SaveForm>
  )
}
