import { createClient } from '@supabase/supabase-js'
import pg from 'pg'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

function setting(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is missing. Run these tests with "pnpm test" from the repository root.`)
  return value
}

const url = setting('NEXT_PUBLIC_SUPABASE_URL')
const publishableKey = setting('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY')
const database = new pg.Client({ connectionString: setting('DATABASE_URL') })

/**
 * Who may read each table. A new table fails the first test until it is added:
 * - venue: that venue's members, and couples marrying there
 * - wedding: that venue's members, and that wedding's couple
 * - staff: that venue's members only
 */
const access: Record<string, 'venue' | 'wedding' | 'staff'> = {
  venues: 'venue',
  venue_branding: 'venue',
  venue_details: 'venue',
  rooms: 'venue',
  room_obstacles: 'venue',
  table_types: 'venue',
  menus: 'venue',
  menu_courses: 'venue',
  menu_items: 'venue',
  weddings: 'wedding',
  wedding_members: 'wedding',
  wedding_menu_items: 'wedding',
  households: 'wedding',
  guests: 'wedding',
  guest_meal_choices: 'wedding',
  layout_tables: 'wedding',
  seat_assignments: 'wedding',
  final_versions: 'wedding',
  invitation_cards: 'wedding',
  wedding_costs: 'wedding',
  wedding_payments: 'wedding',
  venue_drafts: 'staff',
  supply_items: 'staff',
  wedding_supplies: 'staff',
  venue_members: 'staff',
  invitations: 'staff',
  audit_events: 'staff',
}
const tables = Object.keys(access)

type Row = Record<string, unknown>
const venueOf = (table: string, row: Row) => (table === 'venues' ? row.id : row.venue_id)
const weddingOf = (table: string, row: Row) => (table === 'weddings' ? row.id : row.wedding_id)

// token_hash is the one column that no client may read.
const invitationColumns =
  'id,venue_id,wedding_id,kind,role,email,expires_at,accepted_at,accepted_by,revoked_at,created_by,created_at'
const columnsOf = (table: string) => (table === 'invitations' ? invitationColumns : '*')

function newClient() {
  return createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } })
}

async function signIn(email: string) {
  const client = newClient()
  const { error } = await client.auth.signInWithPassword({ email, password: 'local-password-only' })
  if (error) throw new Error(`Could not sign in as ${email}: ${error.message}. Try "pnpm db:reset".`)
  return client
}

async function everyRow(table: string): Promise<Row[]> {
  // As JSON, so values look the same as they do in an API response.
  const result = await database.query<{ row: Row }>(`select to_jsonb(t) as row from public.${table} t`)
  return result.rows.map(({ row }) => {
    if (table === 'invitations') delete row.token_hash
    return row
  })
}

const inOrder = (rows: Row[]) => rows.map((row) => JSON.stringify(Object.entries(row).sort())).sort()

const people = [
  'admin@rosewood.example',
  'staff@rosewood.example',
  'couple1a@rosewood.example',
  'couple1b@rosewood.example',
  'couple2a@rosewood.example',
  'admin@lakeside.example',
  'couple1a@lakeside.example',
] as const

const clients = new Map<string, ReturnType<typeof newClient>>()
const scopes = new Map<string, { staffOf?: string; venue?: string; wedding?: string }>()

beforeAll(async () => {
  await database.connect()
  for (const email of people) {
    clients.set(email, await signIn(email))
    const staff = await database.query(
      'select venue_id from venue_members join auth.users on id = user_id where email = $1',
      [email],
    )
    const couple = await database.query(
      'select venue_id, wedding_id from wedding_members join auth.users on id = user_id where email = $1',
      [email],
    )
    scopes.set(email, {
      staffOf: staff.rows[0]?.venue_id,
      venue: couple.rows[0]?.venue_id,
      wedding: couple.rows[0]?.wedding_id,
    })
  }
})
afterAll(() => database.end())

function mayRead(email: string, table: string, row: Row): boolean {
  const { staffOf, venue, wedding } = scopes.get(email)!
  if (staffOf) return venueOf(table, row) === staffOf
  if (access[table] === 'venue') return venueOf(table, row) === venue
  if (access[table] === 'wedding') return weddingOf(table, row) === wedding
  return false
}

describe('the database itself', () => {
  test('has only the tables listed here, all with RLS on', async () => {
    const { rows } = await database.query(
      `select relname, relrowsecurity from pg_class
       where relnamespace = 'public'::regnamespace and relkind in ('r', 'p', 'v', 'm', 'f') order by relname`,
    )
    expect(rows).toEqual([...tables].sort().map((relname) => ({ relname, relrowsecurity: true })))
  })

  test('gives clients nothing but read access, and strangers nothing at all', async () => {
    const { rows } = await database.query(
      `select r.rolname, c.relname, p.privilege
       from pg_class c
       cross join (values ('anon'), ('authenticated')) r (rolname)
       cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('REFERENCES')) p (privilege)
       where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
         and has_any_column_privilege(r.rolname, c.oid, p.privilege)
       union all
       select r.rolname, c.relname, p.privilege
       from pg_class c
       cross join (values ('anon'), ('authenticated')) r (rolname)
       cross join (values ('DELETE'), ('TRUNCATE'), ('TRIGGER')) p (privilege)
       where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
         and has_table_privilege(r.rolname, c.oid, p.privilege)`,
    )
    const granted = rows.map((row) => `${row.rolname} ${row.privilege} ${row.relname}`).sort()
    expect(granted).toEqual(tables.map((table) => `authenticated SELECT ${table}`).sort())
  })

  test('gives clients no functions to call', async () => {
    const { rows } = await database.query(
      `select p.proname, r.rolname from pg_proc p cross join (values ('anon'), ('authenticated')) r (rolname)
       where p.pronamespace = 'public'::regnamespace and has_function_privilege(r.rolname, p.oid, 'EXECUTE')`,
    )
    expect(rows).toEqual([])
  })
})

describe.each(tables)('%s', (table) => {
  test('has seed rows for both venues, and all four weddings where that applies', async () => {
    const rows = await everyRow(table)
    expect(new Set(rows.map((row) => venueOf(table, row))).size).toBeGreaterThanOrEqual(2)
    if (access[table] === 'wedding') {
      expect(new Set(rows.map((row) => weddingOf(table, row))).size).toBeGreaterThanOrEqual(4)
    }
  })

  test.each(people)('%s reads exactly their own rows', async (email) => {
    const all = await everyRow(table)
    const allowed = all.filter((row) => mayRead(email, table, row))
    // Without rows on both sides, this test would prove nothing.
    expect(allowed.length).toBeLessThan(all.length)
    if (access[table] !== 'staff' || scopes.get(email)!.staffOf) expect(allowed.length).toBeGreaterThan(0)

    const { data, error } = await clients.get(email)!.from(table).select(columnsOf(table))
    expect(error).toBeNull()
    expect(inOrder(data as unknown as Row[])).toEqual(inOrder(allowed))
  })

  test.each(people)('%s gets nothing when asking for other rows by ID', async (email) => {
    const others = (await everyRow(table)).filter((row) => !mayRead(email, table, row))
    const column = access[table] === 'wedding' ? (table === 'weddings' ? 'id' : 'wedding_id') : table === 'venues' ? 'id' : 'venue_id'
    const own = new Set((await everyRow(table)).filter((row) => mayRead(email, table, row)).map((row) => row[column]))
    const ids = [...new Set(others.map((row) => row[column]))].filter((id) => id && !own.has(id))
    expect(ids.length).toBeGreaterThan(0)

    const { data, error } = await clients.get(email)!.from(table).select(columnsOf(table)).in(column, ids)
    expect(error).toBeNull()
    expect(data).toEqual([])
  })

  test('cannot be read without signing in', async () => {
    const { data, error } = await newClient().from(table).select(columnsOf(table))
    expect(error?.code).toBe('42501')
    expect(data).toBeNull()
  })

  // Tries a row from every wedding and venue, so it covers the person's own rows, the other wedding at
  // the same venue, and the other venue. 42501 is "insufficient privilege".
  test('cannot be written by anyone', async () => {
    const before = await everyRow(table)
    const column = table === 'venues' ? 'id' : 'venue_id'
    const venues = [...new Set(before.map((row) => row[column]))]

    // The database numbers audit events itself, and refuses a given ID before it
    // checks permission. Leave the ID out, so that permission is what's tested.
    const oneEach = [...new Map(before.map((row) => [`${venueOf(table, row)} ${weddingOf(table, row)}`, row])).values()]
    const insertable = oneEach.map((row) => (table === 'audit_events' ? { ...row, id: undefined } : row))

    for (const client of [newClient(), ...clients.values()]) {
      const codes = new Set<string | undefined>()
      for (const row of insertable) codes.add((await client.from(table).insert(row)).error?.code)
      for (const id of venues) {
        codes.add((await client.from(table).upsert(insertable.find((row) => row[column] === id)!)).error?.code)
        codes.add((await client.from(table).update({ [column]: id }).eq(column, id)).error?.code)
        codes.add((await client.from(table).delete().eq(column, id)).error?.code)
      }
      expect([...codes]).toEqual(['42501'])
    }
    expect(inOrder(await everyRow(table))).toEqual(inOrder(before))
  }, 30_000)
})

describe('special cases', () => {
  test('nobody can read invitation token hashes', async () => {
    const { error } = await clients.get('admin@rosewood.example')!.from('invitations').select('token_hash')
    expect(error?.code).toBe('42501')
  })

  test('nobody can call the server functions', async () => {
    for (const client of [newClient(), clients.get('admin@rosewood.example')!]) {
      const { error } = await client.rpc('create_venue', { p_name: 'X', p_slug: 'x', p_time_zone: 'UTC' })
      expect(error?.code).toBe('42501')
    }
  })

  test('nobody can add, replace, delete or list venue images', async () => {
    const venues = await database.query('select id from venues')
    for (const client of [newClient(), clients.get('admin@rosewood.example')!]) {
      const images = client.storage.from('venue-assets')
      for (const { id } of venues.rows) {
        const file = new Blob(['x'], { type: 'image/webp' })
        expect((await images.upload(`${id}/test.webp`, file)).error).not.toBeNull()
        expect((await images.upload(`${id}/test.webp`, file, { upsert: true })).error).not.toBeNull()
        expect((await images.list(id)).data ?? []).toEqual([])
      }
    }
    const { rows } = await database.query("select name from storage.objects where name like '%/test.webp'")
    expect(rows).toEqual([])
  })

  test('nobody can create their own account', async () => {
    const { data, error } = await newClient().auth.signUp({
      email: `stranger-${crypto.randomUUID()}@example.com`,
      password: 'local-password-only',
    })
    expect(error?.code).toBe('signup_disabled')
    expect(data.user).toBeNull()
  })

  test('someone who is removed from a venue loses access at once', async () => {
    const client = clients.get('staff@rosewood.example')!
    const removed = await database.query(
      `delete from venue_members where user_id = (select id from auth.users where email = 'staff@rosewood.example')
       returning venue_id, user_id, role, created_at`,
    )
    try {
      for (const table of ['venues', 'weddings', 'guests']) {
        expect((await client.from(table).select()).data).toEqual([])
      }
    } finally {
      const row = removed.rows[0]
      await database.query('insert into venue_members (venue_id, user_id, role, created_at) values ($1, $2, $3, $4)', [
        row.venue_id,
        row.user_id,
        row.role,
        row.created_at,
      ])
    }
  })

  test('a row cannot join another venue or wedding, even for the server', async () => {
    const weddings = await database.query(
      `select w.id, w.venue_id, v.slug from weddings w join venues v on v.id = w.venue_id order by v.slug, w.wedding_date`,
    )
    const [lake1, lake2, rose1] = weddings.rows
    const foreignKey = { code: '23503' }

    // A wedding in another venue.
    await expect(
      database.query(`insert into households (venue_id, wedding_id, display_name) values ($1, $2, 'X')`, [
        rose1.venue_id,
        lake1.id,
      ]),
    ).rejects.toMatchObject(foreignKey)
    // A household in another wedding at the same venue.
    await expect(
      database.query(
        `insert into guests (venue_id, wedding_id, household_id, name)
         select $1, $2, id, 'X' from households where wedding_id = $3 limit 1`,
        [lake1.venue_id, lake2.id, lake1.id],
      ),
    ).rejects.toMatchObject(foreignKey)
    // Another venue's room.
    await expect(
      database.query(`update weddings set room_id = (select id from rooms where venue_id = $1) where id = $2`, [
        rose1.venue_id,
        lake1.id,
      ]),
    ).rejects.toMatchObject(foreignKey)
  })

  test('final versions cannot be changed, even by the server', async () => {
    await expect(database.query('update final_versions set version_number = 99')).rejects.toThrow('cannot be changed')
  })
})
