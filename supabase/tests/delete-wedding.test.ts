import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { afterAll, beforeAll, expect, test } from 'vitest'

// Everything here is rolled back, so the sample weddings stay.
const database = new pg.Client({ connectionString: process.env.DATABASE_URL })
beforeAll(async () => {
  await database.connect()
  await database.query('begin')
})
afterAll(async () => {
  await database.query('rollback')
  await database.end()
})

const count = async (sql: string, values: unknown[]) => Number((await database.query(sql, values)).rows[0].count)

test('deleting a wedding removes every row that belongs to it, and nobody else’s', async () => {
  const { rows } = await database.query(
    `select w.id, w.venue_id, w.couple_names, m.user_id from weddings w join wedding_members m on m.wedding_id = w.id
     join venues v on v.id = w.venue_id where v.slug = 'rosewood' order by w.wedding_date limit 1`,
  )
  const wedding = rows[0]
  // Its own costs, payment and supply, and no copy taken yet, whatever someone did with the sample wedding by hand.
  await database.query('delete from wedding_costs where wedding_id = $1', [wedding.id])
  await database.query(`delete from audit_events where wedding_id = $1 and action = 'exported'`, [wedding.id])
  const saveCost = async (description: string): Promise<string> => {
    const data = { description, quantity: 1, unitPriceCents: 2_500_000, dueDate: null }
    return (await database.query('select save_cost($1, null, $2, null, null, $3) as id', [wedding.venue_id, wedding.id, data])).rows[0].id
  }
  await saveCost('Dinner')
  await database.query('select record_payment($1, null, $2, $3, $4)', [
    wedding.venue_id, wedding.id, await saveCost('Venue hire'),
    { id: randomUUID(), amountCents: 1_000_000, method: 'cash', paidOn: '2026-01-01', reference: 'Deposit' },
  ])
  const supply = { name: 'Fire pit', category: 'other', basis: 'fixed', amount: 3, per: 1, sparePercent: 0, supplier: '', orderDaysBefore: 7 }
  await database.query('select save_wedding_supply($1, null, $2, null, null, $3)', [wedding.venue_id, wedding.id, supply])
  // Found by column, so a table added later is checked too.
  const { rows: tables } = await database.query(
    `select c.table_name as name from information_schema.columns c
     where c.table_schema = 'public' and c.column_name = 'wedding_id' order by 1`,
  )
  expect(tables.length).toBeGreaterThan(9)
  const others: number[] = []
  for (const { name } of tables) {
    expect(await count(`select count(*) from ${name} where wedding_id = $1`, [wedding.id]), `${name} before`).toBeGreaterThan(0)
    others.push(await count(`select count(*) from ${name} where wedding_id <> $1`, [wedding.id]))
  }

  // It has recorded payments, so a copy must be taken first, after the last change to them.
  const remove = () => database.query('select delete_wedding($1, null, $2, $3)', [wedding.venue_id, wedding.id, wedding.couple_names])
  const takeCopy = () => database.query('select export_wedding($1, null, $2) as copy', [wedding.venue_id, wedding.id])
  const refused = async () => {
    await database.query('savepoint before')
    await expect(remove()).rejects.toMatchObject({ code: 'UE409', message: expect.stringContaining('Download the data first') })
    await database.query('rollback to savepoint before')
  }
  await refused()
  const { copy } = (await takeCopy()).rows[0]
  expect(copy.costs).toHaveLength(2)
  expect(copy.costs.flatMap((cost: { payments: object[] }) => cost.payments)).toMatchObject([{ amountCents: 1_000_000, reference: 'Deposit' }])
  expect(copy.supplies).toContainEqual({ ...supply, status: 'to_order', orderedQuantity: null })
  await saveCost('Extra')
  await refused()
  await takeCopy()
  await remove()
  for (const [index, { name }] of tables.entries()) {
    expect(await count(`select count(*) from ${name} where wedding_id = $1`, [wedding.id]), `${name} after`).toBe(0)
    expect(await count(`select count(*) from ${name} where wedding_id <> $1`, [wedding.id]), `${name} others`).toBe(others[index])
  }
  expect(await count('select count(*) from auth.users where id = $1', [wedding.user_id])).toBe(0)
})

test('weddings have no files of their own', async () => {
  // Only venues store pictures. If this fails, delete_wedding must remove the new files too.
  const { rows } = await database.query('select id from storage.buckets order by id')
  expect(rows).toEqual([{ id: 'venue-assets' }])
})
