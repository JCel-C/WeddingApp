import { admin } from './helpers'

/** Matches only addresses made by newAddress, such as staff-<uuid>@example.com. */
const madeByTests = /^[a-z]+-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}@example\.com$/

/** Removes the accounts and invitations that the tests added to the sample venues. */
export default async function cleanUp() {
  const { data: invitations } = await admin.from('invitations').select('id, email').throwOnError()
  const ids = invitations.filter(({ email }) => madeByTests.test(email)).map(({ id }) => id)
  if (ids.length > 0) await admin.from('invitations').delete().in('id', ids).throwOnError()

  const accounts: string[] = []
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 })
    if (error) throw error
    accounts.push(...data.users.filter(({ email }) => madeByTests.test(email ?? '')).map(({ id }) => id))
    if (data.users.length < 200) break
  }
  for (const id of accounts) await admin.auth.admin.deleteUser(id)
}
