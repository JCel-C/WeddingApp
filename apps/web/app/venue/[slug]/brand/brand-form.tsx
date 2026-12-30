'use client'

import { brandingSchema, contrastRatio, fontLabels, fontNames, minimumContrast, type Branding } from '@repo/brand'
import { useState } from 'react'
import { Branded } from '../../../branded'
import { Button, Field, Select, TextArea } from '../../../ui'
import { SaveForm, send } from '../save'
import { Panel } from '../console'
import { ImageField } from './image-field'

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

export function BrandForm(props: {
  venueId: string
  saved: Branding
  logoPath: string | null
  coverPath: string | null
}) {
  const [brand, setBrand] = useState(props.saved)
  const [logoPath, setLogoPath] = useState(props.logoPath)
  const [coverPath, setCoverPath] = useState(props.coverPath)
  const change = (part: Partial<Branding>) => setBrand((old) => ({ ...old, ...part }))
  const url = `/api/venues/${props.venueId}/branding`

  // While a colour is half typed, the preview keeps the saved one.
  const shown = {
    ...brand,
    primaryColour: isColour(brand.primaryColour) ? brand.primaryColour.trim() : props.saved.primaryColour,
    accentColour: isColour(brand.accentColour) ? brand.accentColour.trim() : props.saved.accentColour,
    logoPath,
    coverPath,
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
          <ImageField label="Logo" url={`${url}/images/logo`} path={logoPath} onChange={setLogoPath} />
          <ImageField label="Cover photo" url={`${url}/images/cover`} path={coverPath} onChange={setCoverPath} />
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
