import { expect, test } from '@playwright/test'

test('the home page shows the row stored in the database', async ({ page, request }) => {
  // Ask the database directly, so the test fails if the page shows fixed text.
  const response = await request.get(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/app_status?select=message`, {
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '' },
  })
  expect(response.ok()).toBe(true)
  const [row] = (await response.json()) as { message: string }[]
  if (!row) throw new Error('app_status is empty. Run "pnpm db:reset".')

  await page.goto('/')
  await expect(page.getByTestId('status')).toHaveText(row.message)
})
