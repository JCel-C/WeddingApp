# Putting it online

Nothing here has been done yet. Each stage needs the owner's approval first. Only invented data goes online until the last section is complete.

## Decide first

- [ ] The product name, app ID and domain. The app ID is hard to change after the first build.
- [ ] Where data is stored. Supabase has no region in Africa. Ireland is suggested, for both the database and the website.
- [x] Whether there is an iPhone to test with. No, so Android comes first.
- [ ] How long weddings and backups are kept. 90 days after the wedding date is suggested.

## Accounts, made by the owner

| Service | For | Plan |
|---|---|---|
| Supabase | Two projects, staging and alpha | Free, until real guest data |
| Vercel | Two projects, staging and alpha | Pro |
| Resend | Invitation emails | Free |
| Sentry | Error reports. **Choose the EU region when signing up, because it can't be changed** | Free |
| Expo | Building the phone app | Free |
| Apple Developer | Installing on iPhones. **Not now:** Android comes first | Paid each year |
| Domain name | Email and web address | Paid each year |

## Set up staging, then repeat for alpha

1. Put the name and app ID in `packages/core/product.json`.
2. Supabase: create the project, then link it and add the tables. Do **not** load `seed.sql`, because its password is public.

   ```powershell
   pnpm exec supabase link
   ```

   ```powershell
   pnpm exec supabase db push
   ```

3. Supabase, Authentication settings: turn off new sign-ups, and set the shortest password to 10 characters. The app creates accounts itself, from invitations.
4. Resend: verify the domain, and make an API key that can only send.
5. Sentry: make one project, and turn on "Prevent Storing of IP Addresses".
6. Copy `.env.example` to `.env.staging`, fill it in, and check it:

   ```powershell
   pnpm check:release staging
   ```

7. Vercel: import the repository with `apps/web` as its root folder, choose the function region, and enter every setting except `DATABASE_URL` and those starting with `EXPO_`.
8. Expo: enter the `EXPO_PUBLIC_` settings. Staging uses Expo's `preview` environment, and alpha uses `production`. Then, in `apps/mobile`, build:

   ```powershell
   pnpm dlx eas-cli build --profile staging --platform android
   ```

   An iPhone must be registered first, with `pnpm dlx eas-cli device:create`.
9. Create a venue with invented details. Its first admin gets an invitation by email.

   ```powershell
   pnpm venue:create --staging "Test Venue" test-venue you@your-domain
   ```

## Before each release

```powershell
pnpm check:secrets --history
```

Also run the usual checks, and take a backup before adding migrations.

## Backups

Docker Desktop must be running.

```powershell
pnpm backup alpha
```

The folder it makes in `backups/` holds names, dietary needs and allergies, without encryption. Keep it on an encrypted disk, and delete it on time: a deleted wedding is still in older backups.

To restore, use an **empty** project that has the same migrations:

```powershell
pnpm restore staging backups/<folder>
```

Then set the same `GUEST_LINK_SECRET` as before, or every guest link stops working. Everyone signs in again.

## Prove it

- [ ] The whole chain, from venue to printed sheets, on an iPhone, an Android phone and a laptop
- [ ] An alpha backup restored into an empty project
- [ ] A test wedding deleted
- [ ] A test error arrives in Sentry, and names nobody

## Before real guest data

- [ ] Supabase Pro: the free plan has no automatic backups, and pauses after a week without use
- [ ] The privacy notice reviewed by a lawyer, and every square bracket in `packages/core/src/privacy.ts` filled in
- [ ] Advice on storing health and children's details outside South Africa. It may need the Information Regulator's approval first
- [ ] Agreements in place with the venue and with each service above
