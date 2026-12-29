import { expect, test, type Locator } from '@playwright/test'
import { admin, emailedLink, guestLink, makeVenue, makePartner, makeWedding, newAddress, signIn, type TestVenue } from './helpers'
import sharp from 'sharp'

let venue: TestVenue
test.beforeEach(async () => {
  venue = await makeVenue()
})
test.afterEach(() => venue.remove())

/** The contrast that a person sees, worked out from what the browser drew. */
function shownContrast(element: Locator) {
  return element.evaluate((node) => {
    const canvas = document.createElement('canvas').getContext('2d')!
    const luminance = (colour: string) => {
      canvas.fillStyle = colour
      canvas.fillRect(0, 0, 1, 1)
      const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((value) => {
        const channel = value / 255
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
    }
    let background: Element | null = node
    while (background && getComputedStyle(background).backgroundColor === 'rgba(0, 0, 0, 0)') {
      background = background.parentElement
    }
    const [light, dark] = [
      luminance(getComputedStyle(node).color),
      luminance(getComputedStyle(background!).backgroundColor),
    ].sort((a, b) => b - a)
    return (light! + 0.05) / (dark! + 0.05)
  })
}

test('an admin sets up everything a couple needs, using only the console', async ({ page, request }) => {
  await signIn(page, venue.admin)
  await expect(page.getByText('No weddings yet.')).toBeVisible()

  // A room, typed with a decimal comma.
  await page.getByRole('link', { name: 'Admin' }).click()
  await page.getByRole('link', { name: 'Rooms' }).click()
  await page.getByRole('link', { name: 'Add room' }).click()
  await page.getByLabel('Room name').fill('Garden hall')
  await page.getByLabel('Room width (m)').fill('12,5')
  await page.getByLabel('Room length (m)').fill('20')
  await page.getByLabel('Most guests seated').fill('120')
  await page.getByRole('button', { name: 'Add obstacle' }).click()
  await page.getByLabel('What is it?').fill('Bar')
  await page.getByLabel('From left wall (m)').fill('10')
  await page.getByLabel('Width (m)', { exact: true }).fill('3')
  await page.getByLabel('Length (m)', { exact: true }).fill('1')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('“Bar” doesn’t fit inside the room.')).toBeVisible()
  await page.getByLabel('From left wall (m)').fill('9.5')
  const plan = page.getByRole('img', { name: 'Room plan, to scale' })
  await expect(plan).toContainText('Bar')
  // The bar is 3 m wide and touches the right wall of a 12.5 by 20 m room.
  const walls = (await plan.getByTestId('walls').boundingBox())!
  const bar = (await plan.getByTestId('obstacle').boundingBox())!
  expect(Math.abs(bar.x + bar.width - (walls.x + walls.width))).toBeLessThan(3)
  expect(bar.width / walls.width).toBeCloseTo(3 / 12.5, 1)
  expect(walls.width / walls.height).toBeCloseTo(12.5 / 20, 1)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('12.5 × 20 m · seats up to 120')).toBeVisible()

  // A round table.
  await page.getByRole('link', { name: 'Tables' }).click()
  await page.getByRole('link', { name: 'Add table' }).click()
  await page.getByLabel('Table name').fill('Round of ten')
  await page.getByLabel('Diameter (m)').fill('1.8')
  await page.getByLabel('Seats').fill('10')
  await page.getByLabel('How many you own').fill('12')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Round, 1.8 m · seats 10 · you own 12')).toBeVisible()

  // A menu with two courses, put in order.
  await page.getByRole('link', { name: 'Menus' }).click()
  await page.getByRole('link', { name: 'Add menu' }).click()
  await page.getByLabel('Menu name').fill('Summer menu')
  await page.getByLabel('Course name').fill('Main')
  await page.getByLabel('Dish name').fill('Beef fillet')
  await page.getByRole('button', { name: 'Add course' }).click()
  const second = page.getByRole('group', { name: 'Course 2' })
  await second.getByLabel('Course name').fill('Starter')
  await second.getByLabel('Dish name').fill('Gazpacho')
  await second.getByLabel('Vegan').check()
  await page.getByRole('button', { name: 'Move Starter up' }).click()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Starter · Main')).toBeVisible()

  // A wedding, then the couple's invitation.
  await page.getByRole('link', { name: 'Weddings' }).click()
  await page.getByRole('link', { name: 'Create wedding' }).click()
  await page.getByLabel('Couple’s names').fill('Zola & Kim')
  await page.getByLabel('Wedding date').fill('2030-05-04')
  await page.getByLabel('Last day for guests to reply').fill('2030-05-05')
  await page.getByLabel('Room').selectOption('Garden hall')
  await page.getByLabel('Menu').selectOption('Summer menu')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('can’t be after the wedding')).toBeVisible()
  await page.getByLabel('Last day for guests to reply').fill('2030-04-04')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Zola & Kim' })).toBeVisible()

  const address = newAddress('couple')
  await page.getByLabel('Email to invite').fill(address)
  await page.getByRole('button', { name: 'Invite couple' }).click()
  await expect(page.getByText(`Invitation sent to ${address}`)).toBeVisible()
  await expect(page.getByRole('list', { name: 'Pending invitations' })).toContainText(address)
  expect(await emailedLink(request, address)).toContain('/invite/')

  // What was stored, which is what the couple's app will read.
  const { data } = await admin
    .from('weddings')
    .select('rsvp_deadline, rooms (width_mm, room_obstacles (x_mm)), menus (menu_courses (name, menu_items (dietary_tags)))')
    .eq('venue_id', venue.id)
    .single()
    .throwOnError()
  // The end of 4 April in Johannesburg, two hours ahead of UTC.
  expect(new Date(data.rsvp_deadline!).toISOString()).toBe('2030-04-04T21:59:59.000Z')
  expect(data.rooms).toEqual({ width_mm: 12_500, room_obstacles: [{ x_mm: 9_500 }] })
  expect(data.menus!.menu_courses.find((course) => course.name === 'Starter')!.menu_items).toEqual([
    { dietary_tags: ['vegan'] },
  ])
})

test('the brand preview changes at once, and saving changes the invitation page', async ({ page, browser, request }) => {
  const { wedding } = await makeWedding(venue.id)
  await signIn(page, venue.admin)
  await expect(page).toHaveURL(venue.home)
  await page.goto(`${venue.home}/brand`)
  const preview = page.getByRole('region', { name: 'Preview' })
  const button = preview.getByRole('button')

  await page.getByLabel('Main colour', { exact: true }).fill('#0A5C36')
  await expect(button).toHaveCSS('background-color', 'rgb(10, 92, 54)')
  await expect(button).toHaveCSS('color', 'rgb(255, 255, 255)')
  await page.getByLabel('Venue name').fill('Fig Tree Farm')
  await page.getByLabel('Welcome text').fill('We can’t wait to host you.')
  await page.getByLabel('Font').selectOption('Lora')
  await expect(preview.getByRole('heading', { name: 'Fig Tree Farm' })).toHaveCSS('font-family', /Lora/)
  // Nothing is stored until it is saved.
  const before = await admin.from('venues').select('name').eq('id', venue.id).single().throwOnError()
  expect(before.data.name).toBe('Test Venue')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()

  // The running site shows the new look to a couple straight away.
  const address = newAddress('couple')
  await page.goto(`${venue.home}/weddings/${wedding}`)
  await page.getByLabel('Email to invite').fill(address)
  await page.getByRole('button', { name: 'Invite couple' }).click()
  await expect(page.getByText(`Invitation sent to ${address}`)).toBeVisible()
  const couple = await browser.newPage()
  await couple.goto(await emailedLink(request, address))
  await expect(couple.getByRole('heading', { name: 'Fig Tree Farm' })).toHaveCSS('font-family', /Lora/)
  await expect(couple.getByText('We can’t wait to host you.')).toBeVisible()
  await expect(couple.getByRole('button', { name: 'Accept invitation' })).toHaveCSS(
    'background-color',
    'rgb(10, 92, 54)',
  )
  await couple.close()
})

test('the makers’ look is on the app’s own pages, and never on a venue’s', async ({ page, browser, request }) => {
  const navy = 'rgb(21, 34, 65)'
  const { wedding } = await makeWedding(venue.id)
  await page.goto('/sign-in')
  const logo = page.getByRole('img', { name: 'Nodes & Notions' })
  await expect(logo).toBeVisible()
  expect(await logo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  await expect(page.getByRole('button', { name: 'Sign in' })).toHaveCSS('background-color', navy)
  await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('font-family', /Nunito Sans/)
  await signIn(page, venue.admin)
  await expect(page.getByRole('link', { name: 'Dashboard' })).toHaveCSS('background-color', navy)
  await expect(page.getByText('By Nodes & Notions')).toBeVisible()

  // This venue has only just picked its colours, and has no logo or font.
  await admin
    .from('venue_branding')
    .update({ primary_colour: '#7a2e3a', accent_colour: '#c9a227' })
    .eq('venue_id', venue.id)
    .throwOnError()
  const link = await guestLink(request, wedding, await makePartner(venue.id, wedding))
  const guest = await browser.newPage()
  for (const path of [link.path, `${link.path}/privacy`]) {
    await guest.goto(path)
    const title = guest.getByRole('heading', { level: 1 })
    await expect(title).toHaveCSS('color', 'rgb(122, 46, 58)')
    await expect(title).toHaveCSS('font-family', /^system-ui/)
    await expect(title).toHaveCSS('text-transform', 'none')
    expect(await guest.content()).not.toMatch(/Nodes (&|&amp;) Notions|\/brand\/(icon|logo)/)
  }
  await guest.close()
})

test('colours that are hard to read still give readable text', async ({ page }) => {
  await signIn(page, venue.admin)
  await expect(page).toHaveURL(venue.home)
  await page.goto(`${venue.home}/brand`)
  const preview = page.getByRole('region', { name: 'Preview' })
  for (const colour of ['#ffe066', '#ffffff', '#808080', '#ff0000', '#00ff00', '#000000']) {
    await page.getByLabel('Main colour', { exact: true }).fill(colour)
    await page.getByLabel('Accent colour', { exact: true }).fill(colour)
    for (const text of [preview.getByRole('button'), preview.getByRole('heading'), preview.getByText('Saturday')]) {
      expect(await shownContrast(text), `${colour} ${await text.textContent()}`).toBeGreaterThanOrEqual(4.5)
    }
  }
  await page.getByLabel('Main colour', { exact: true }).fill('#ffe066')
  await expect(page.getByText('White text would be hard to read').first()).toBeVisible()
})

test('staff manage weddings, but have no admin area', async ({ page }) => {
  await signIn(page, venue.staff)
  await expect(page).toHaveURL(venue.home)
  await expect(page.getByRole('link', { name: 'Weddings', exact: true })).toBeVisible()
  for (const name of ['Admin', 'Rooms', 'Change what you have']) await expect(page.getByRole('link', { name })).toHaveCount(0)
  for (const path of ['/admin', '/rooms', '/rooms/new', '/tables', '/menus', '/brand', '/team']) {
    await page.goto(venue.home + path)
    await expect(page).toHaveURL(venue.home)
  }
  await page.goto(`${venue.home}/weddings/new`)
  await page.getByLabel('Couple’s names').fill('Made by staff')
  await page.getByLabel('Wedding date').fill('2030-05-04')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Made by staff' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Invite couple' })).toBeVisible()
})

test('an admin invites staff, cancels an invitation and removes someone', async ({ page, browser }) => {
  await signIn(page, venue.admin)
  await page.getByRole('link', { name: 'Admin' }).click()
  await page.getByRole('link', { name: 'Team' }).click()
  const address = newAddress('newstaff')
  await page.getByLabel('Email to invite').fill(address)
  await page.getByRole('button', { name: 'Send invitation' }).click()
  const pending = page.getByRole('list', { name: 'Pending invitations' })
  await expect(pending).toContainText(`${address} (staff)`)
  await pending.getByRole('button', { name: 'Cancel invitation' }).click()
  await pending.getByRole('button', { name: 'Yes, cancel invitation' }).click()
  await expect(pending).toHaveCount(0)

  const staff = await browser.newPage()
  await signIn(staff, venue.staff)
  await expect(staff).toHaveURL(venue.home)
  const members = page.getByRole('list', { name: 'Team members' })
  await members.getByRole('button', { name: 'Remove from team' }).click()
  await members.getByRole('button', { name: 'Yes, remove from team' }).click()
  await expect(members).not.toContainText(venue.staff)
  expect((await staff.goto(venue.home))?.status()).toBe(404)
  await staff.close()
})

test('removing a dish that guests chose warns first, then clears their choice', async ({ page }) => {
  const { menu, beef, guest, risotto } = await makeWedding(venue.id)
  const choices = () => admin.from('guest_meal_choices').select('item_id').eq('guest_id', guest).throwOnError()
  await signIn(page, venue.admin)
  await expect(page).toHaveURL(venue.home)
  await page.goto(`${venue.home}/menus/${menu}`)

  // Renaming keeps the choice.
  await page.getByRole('group', { name: 'Dish 1' }).getByLabel('Dish name').fill('Beef fillet')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL(`${venue.home}/menus`)
  expect((await choices()).data).toEqual([{ item_id: beef }])

  await page.goto(`${venue.home}/menus/${menu}`)
  await page.getByRole('button', { name: 'Remove Beef fillet' }).click()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('1 guest has already chosen')).toBeVisible()
  expect((await choices()).data).toHaveLength(1)
  await page.getByRole('button', { name: 'Go back' }).click()
  await page.getByRole('button', { name: 'Save' }).click()
  await page.getByRole('button', { name: 'Save anyway' }).click()
  await expect(page).toHaveURL(`${venue.home}/menus`)
  expect((await choices()).data).toEqual([])
  const offered = await admin.from('wedding_menu_items').select('item_id').eq('venue_id', venue.id).throwOnError()
  expect(offered.data).toEqual([{ item_id: risotto }])
})

test('changing a wedding’s menu warns first, and a menu in use can’t be deleted', async ({ page }) => {
  const { menu, wedding } = await makeWedding(venue.id)
  await signIn(page, venue.admin)
  await expect(page).toHaveURL(venue.home)
  await page.goto(`${venue.home}/weddings/${wedding}`)
  await page.getByLabel('Menu').selectOption('Decide later')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('The couple has already picked dishes')).toBeVisible()

  await page.goto(`${venue.home}/menus/${menu}`)
  await page.getByRole('button', { name: 'Delete menu' }).click()
  await page.getByRole('button', { name: 'Yes, delete menu' }).click()
  await expect(page.getByText('A wedding is using this')).toBeVisible()
})

test('a room that a colleague changed meanwhile is not overwritten', async ({ page, browser }) => {
  const { data: room } = await admin
    .from('rooms')
    .insert({ venue_id: venue.id, name: 'Hall', width_mm: 10_000, length_mm: 10_000, max_seated_guests: 80 })
    .select()
    .single()
    .throwOnError()
  await signIn(page, venue.admin)
  await expect(page).toHaveURL(venue.home)
  await page.goto(`${venue.home}/rooms/${room.id}`)
  const colleague = await browser.newPage()
  await signIn(colleague, venue.admin)
  await expect(colleague).toHaveURL(venue.home)
  await colleague.goto(`${venue.home}/rooms/${room.id}`)
  await colleague.getByLabel('Most guests seated').fill('70')
  await colleague.getByRole('button', { name: 'Save' }).click()
  await expect(colleague.getByText('seats up to 70')).toBeVisible()
  await colleague.close()

  await page.getByLabel('Most guests seated').fill('90')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Someone else has changed this room.')).toBeVisible()
  const { data } = await admin.from('rooms').select('max_seated_guests').eq('id', room.id).single().throwOnError()
  expect(data.max_seated_guests).toBe(70)
})

test('pictures are redrawn without hidden data, and other files are refused', async ({ page, request }) => {
  await signIn(page, venue.admin)
  await expect(page).toHaveURL(venue.home)
  await page.goto(`${venue.home}/brand`)
  const photo = await sharp({ create: { width: 3000, height: 1000, channels: 3, background: '#336699' } })
    .withExif({ IFD0: { Copyright: 'hidden-detail' } })
    .jpeg()
    .toBuffer()
  expect(photo.includes('hidden-detail')).toBe(true)
  await page.getByLabel('Cover photo').setInputFiles({ name: 'cover.jpg', mimeType: 'image/jpeg', buffer: photo })
  const image = page.getByRole('region', { name: 'Preview' }).locator('img')
  await expect(image).toBeVisible()
  await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBe(2000)
  const stored = await (await request.get((await image.getAttribute('src'))!)).body()
  expect(stored.includes('hidden-detail')).toBe(false)

  const script = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')
  await page.getByLabel('Logo').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: script })
  await expect(page.getByText('Choose a JPEG, PNG or WebP picture.')).toBeVisible()

  await page.getByRole('button', { name: 'Remove cover photo' }).click()
  await expect(image).toHaveCount(0)
  await expect
    .poll(async () => (await admin.storage.from('venue-assets').list(venue.id)).data?.length)
    .toBe(0)
})

test('every console page fits a phone', async ({ page }) => {
  const { menu, wedding } = await makeWedding(venue.id)
  await page.setViewportSize({ width: 360, height: 740 })
  await signIn(page, venue.admin)
  await expect(page).toHaveURL(venue.home)
  const paths = ['', '/admin', '/rooms/new', '/tables/new', '/menus', `/menus/${menu}`, `/weddings/${wedding}`, '/brand', '/team']
  for (const path of paths) {
    await page.goto(venue.home + path)
    const width = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(width, path).toBeLessThanOrEqual(360)
  }
})
