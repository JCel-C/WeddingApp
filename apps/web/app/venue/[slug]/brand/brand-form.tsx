'use client'

import { brandingSchema, contrastRatio, fontLabels, fontNames, minimumContrast, type Branding } from '@repo/brand'
import { useState } from 'react'
import { Branded, type VenueBrand } from '../../../branded'
import { Button, Field, Select, TextArea } from '../../../ui'
import { SaveForm, send } from '../save'
import { Panel } from '../console'
import { ImageField } from './image-field'
import { InvitationPreview } from './invitation-preview'

const isColour = (text: string) => /^#[0-9a-f]{6}$/i.test(text.trim())

interface ColourProps {
  label: string
  value: string
  onChange: (value: string) => void
}

function ColourField({ label, value, onChange }: ColourProps) {
  const pale = isColour(value) && contrastRatio('#ffffff', value.trim()) < minimumContrast
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-end gap-2">
        <Field label={label} value={value} spellCheck={false} onChange={(event) => onChange(event.target.value)} />
        <input
          type="color"
          aria-label={`Pick the ${label.toLowerCase()}`}
          className="h-12 w-14 shrink-0"
          value={isColour(value) ? value.trim().toLowerCase() : '#000000'}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
      {pale && (
        <p role="status" className="text-sm text-muted">
          White text would be hard to read on this colour, so text on it will be dark.
        </p>
      )}
    </div>
  )
}

type Photos = Pick<VenueBrand, 'logoPath' | 'coverPath' | 'ceremonyPath' | 'receptionPath'>

export function BrandForm(props: { venueId: string; slug: string; saved: Branding; photos: Photos }) {
  const [brand, setBrand] = useState(props.saved)
  const [photos, setPhotos] = useState(props.photos)
  const changePhoto = (name: keyof Photos) => (path: string | null) => setPhotos((old) => ({ ...old, [name]: path }))
  const change = (part: Partial<Branding>) => setBrand((old) => ({ ...old, ...part }))
  const url = `/api/venues/${props.venueId}/branding`

  // While a colour is half typed, the preview keeps the saved one.
  const shown = {
    ...brand,
    primaryColour: isColour(brand.primaryColour) ? brand.primaryColour.trim() : props.saved.primaryColour,
    accentColour: isColour(brand.accentColour) ? brand.accentColour.trim() : props.saved.accentColour,
    ...photos,
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="flex min-w-0 flex-col gap-6">
        <Panel title="Name, colours and words" icon="brand">
          <SaveForm url={url} schema={brandingSchema} read={() => brand} request={(data) => send('PUT', url, data)}>
            <Field label="Venue name" value={brand.name} onChange={(event) => change({ name: event.target.value })} />
            <ColourField
              label="Main colour"
              value={brand.primaryColour}
              onChange={(primaryColour) => change({ primaryColour })}
            />
            <ColourField
              label="Accent colour"
              value={brand.accentColour}
              onChange={(accentColour) => change({ accentColour })}
            />
            <Select
              label="Font"
              value={brand.font}
              onChange={(event) => change({ font: fontNames.find((font) => font === event.target.value) ?? 'system' })}
            >
              {fontNames.map((font) => (
                <option key={font} value={font}>
                  {fontLabels[font]}
                </option>
              ))}
            </Select>
            <TextArea
              label="Welcome text"
              value={brand.welcomeText}
              onChange={(event) => change({ welcomeText: event.target.value })}
            />
          </SaveForm>
        </Panel>
        <Panel title="Pictures" icon="venue">
          <ImageField label="Logo" url={`${url}/images/logo`} path={photos.logoPath} onChange={changePhoto('logoPath')} />
          <ImageField label="Cover photo" url={`${url}/images/cover`} path={photos.coverPath} onChange={changePhoto('coverPath')} />
          <ImageField
            label="Ceremony photo"
            url={`${url}/images/ceremony`}
            path={photos.ceremonyPath}
            onChange={changePhoto('ceremonyPath')}
          />
          <ImageField
            label="Reception photo"
            url={`${url}/images/reception`}
            path={photos.receptionPath}
            onChange={changePhoto('receptionPath')}
          />
          <p className="text-sm text-muted">
            Guests see a photo as soon as it is saved. Use only photos that you may show, because photographers often own
            theirs. The ceremony and reception photos show only to guests of that part, when it is at your venue.
          </p>
        </Panel>
        <Panel title="The invitation" icon="mail">
          <InvitationPreview slug={props.slug} look={shown} />
        </Panel>
      </div>
      <section aria-label="Preview" className="min-w-0 lg:sticky lg:top-8">
        <div className="mx-auto max-w-sm overflow-hidden rounded-3xl border border-line shadow-card">
          <Branded brand={shown}>
            <p className="self-start rounded-full bg-accent px-3 py-1 text-sm text-on-accent">Saturday 20 March</p>
            <Button type="button">Reply to the invitation</Button>
          </Branded>
        </div>
      </section>
    </div>
  )
}
