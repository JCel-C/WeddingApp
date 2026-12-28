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

  await database.query('select delete_wedding($1, null, $2, $3)', [wedding.venue_id, wedding.id, wedding.couple_names])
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
