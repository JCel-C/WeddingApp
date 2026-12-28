import { expect, test } from 'vitest'
import { areaOf, cleanReport } from './reports'

const secrets = ['Thandi Example', 'peanuts', 'guest@example.com', 'TOKEN123', '10.1.2.3', 'cookie-value']

test('an error report holds nothing about a person', () => {
  const report = {
    event_id: 'abc',
    timestamp: 1,
    platform: 'javascript',
    environment: 'alpha',
    message: 'Thandi Example',
    user: { email: 'guest@example.com', ip_address: '10.1.2.3' },
    request: { url: 'https://x.example/i/TOKEN123', headers: { cookie: 'cookie-value' }, data: 'peanuts' },
    breadcrumbs: [{ message: 'peanuts' }],
    contexts: { state: { allergy: 'peanuts' } },
    extra: { guest: 'Thandi Example' },
    transaction: '/i/TOKEN123',
    exception: {
      values: [
        {
          type: 'TypeError',
          value: 'Thandi Example is allergic to peanuts',
          stacktrace: {
            frames: [
              { filename: 'https://x.example/i/TOKEN123', function: 'onclick', lineno: 1, vars: { allergy: 'peanuts' } },
              { filename: 'https://x.example/_next/static/a.js?id=TOKEN123', function: 'save', lineno: 2, colno: 3, in_app: true },
            ],
          },
        },
        { type: 'Thandi Example', value: 'peanuts' },
      ],
    },
  }
  const clean = cleanReport(report, new Error('Thandi Example is allergic to peanuts'), '/i')
  for (const secret of secrets) expect(JSON.stringify(clean)).not.toContain(secret)
  expect(clean.tags.route).toBe('/i')
  expect(clean.exception.values).toMatchObject([
    {
      type: 'TypeError',
      value: '(message removed)',
      stacktrace: { frames: [{ filename: '(page)' }, { filename: '/_next/static/a.js', function: 'save', lineno: 2, colno: 3 }] },
    },
    { type: 'Error' },
  ])
})

test('a database code is kept, and other text is not', () => {
  const value = (error: unknown) => cleanReport({ exception: { values: [{ type: 'Error' }] } }, error, 'other').exception.values[0]!.value
  expect(value(new Error('Database error 23505'))).toBe('23505')
  expect(value(new Error('Could not read a menu: PGRST116'))).toBe('PGRST116')
  expect(value({ code: '42P01', message: 'peanuts' })).toBe('42P01')
  expect(value({ code: 'ECONNREFUSED' })).toBe('ECONNREFUSED')
  for (const error of [new Error('Allergy: NUTS1'), { code: 'peanuts' }, 'peanuts', null, new Error('0821234567')]) {
    expect(value(error)).toBe('(message removed)')
  }
})

test('an address becomes only the part of the app', () => {
  expect(areaOf('/i/TOKEN123')).toBe('/i')
  expect(areaOf('/venue/rosewood/weddings/1')).toBe('/venue')
  expect(areaOf('/invite')).toBe('/invite')
  expect(areaOf('/individual')).toBe('other')
  expect(areaOf('/')).toBe('other')
})
