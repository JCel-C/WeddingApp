import { describe, expect, test } from 'vitest'
import { acceptInvitationSchema, invitationTokenIn, canInvite, canManage, createInvitationSchema, isInvitationUsable, signInSchema } from './access'

test('admins invite staff and couples, staff invite only couples', () => {
  expect(canInvite('admin', 'venue')).toBe(true)
  expect(canInvite('admin', 'couple')).toBe(true)
  expect(canInvite('staff', 'venue')).toBe(false)
  expect(canInvite('staff', 'couple')).toBe(true)
})

test('staff manage weddings and setup, but not branding, the team, a wedding’s data or cancelling payments', () => {
  const areas = ['weddings', 'setup', 'branding', 'team', 'data', 'payments'] as const
  expect(areas.filter((area) => canManage('admin', area))).toEqual(areas)
  expect(areas.filter((area) => canManage('staff', area))).toEqual(['weddings', 'setup'])
})

describe('isInvitationUsable', () => {
  const now = new Date('2027-01-10T12:00:00Z')
  const fresh = { expiresAt: new Date('2027-01-10T12:00:01Z'), acceptedAt: null, revokedAt: null }

  test('accepts one that is unused and in date', () => {
    expect(isInvitationUsable(fresh, now)).toBe(true)
  })
  test('refuses one that is expired, including at the exact moment', () => {
    expect(isInvitationUsable({ ...fresh, expiresAt: now }, now)).toBe(false)
  })
  test('refuses one that is used or cancelled', () => {
    expect(isInvitationUsable({ ...fresh, acceptedAt: now }, now)).toBe(false)
    expect(isInvitationUsable({ ...fresh, revokedAt: now }, now)).toBe(false)
  })
})

test('email addresses are trimmed and lower-cased', () => {
  expect(signInSchema.parse({ email: ' Thandi@Example.com ', password: 'x' }).email).toBe('thandi@example.com')
})

test('a couple invitation needs a wedding, and a venue one needs a role', () => {
  const id = crypto.randomUUID()
  expect(createInvitationSchema.safeParse({ kind: 'couple', email: 'a@example.com' }).success).toBe(false)
  expect(createInvitationSchema.safeParse({ kind: 'venue', venueId: id, email: 'a@example.com' }).success).toBe(false)
  expect(
    createInvitationSchema.safeParse({ kind: 'venue', venueId: id, role: 'owner', email: 'a@example.com' }).success,
  ).toBe(false)
})

test('a new password needs ten characters', () => {
  const token = 'a'.repeat(43)
  expect(acceptInvitationSchema.safeParse({ token, password: '123456789' }).success).toBe(false)
  expect(acceptInvitationSchema.safeParse({ token, password: '1234567890' }).success).toBe(true)
  expect(acceptInvitationSchema.safeParse({ token }).success).toBe(true)
})

test('an invitation token is found in a pasted link', () => {
  const token = 'Ab_-'.repeat(11).slice(0, 43)
  const link = `https://app.example/invite/${token}`
  for (const text of [token, link, ` ${link}\n`, `Accept the invitation: ${link}`, `${link}?from=email`]) {
    expect(invitationTokenIn(text)).toBe(token)
  }
  for (const text of ['', 'hello', 'https://app.example/invite/short', `${link}x`]) {
    expect(invitationTokenIn(text)).toBeNull()
  }
})
