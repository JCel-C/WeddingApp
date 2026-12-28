# Progress

## Phase 0: Foundations (done 2026-12-28)

Built: monorepo, web page, mobile screen, local Supabase, unit, database and end-to-end tests, CI workflow, docs.

**Done when**
- [x] A clean clone runs by following the README on Windows. Checked 2026-12-28 with a clean export of the repository on a PC that already had the prerequisites.
- [x] The web app and the mobile app (in Expo Go) each show a page that reads from the local database. The owner confirmed the message on a phone on 2026-12-28.
- [x] Every command in section 2 works, and CI passes. First passing run: https://github.com/JCel-C/WeddingApp/actions/runs/52274985944

## Phase 1: Accounts, tenancy and data (done 2026-12-28)

Built: every table in section 4, RLS, seed data for two venues with two weddings each, web and mobile sign-in, emailed invitations, role checks, and a script that creates venues.

**Done when**
- [x] Automated tests try to read and write across venues, and across two weddings at the same venue, for every table. All attempts fail. See `supabase/tests/isolation.test.ts`. Loosening the rules on purpose, in four ways, made the tests fail each time.
- [x] Clients cannot write to any table directly.
- [x] Venue staff and couples each reach only their own area. See `apps/web/e2e/access.spec.ts`.
- [x] Expired and already used invitations are refused. See `apps/web/e2e/invitations.spec.ts`.

The mobile sign-in builds for Android and iPhone, but has not been tried on a phone yet.

## Phase 2: Venue setup and branding (done 2026-12-28)

Built: the venue console, with weddings, rooms, tables, menus, brand and team. The couple's invitation page uses the venue's brand.

**Done when**, all in `apps/web/e2e/setup.spec.ts` and `venue-api.spec.ts`:
- [x] A venue admin can set up everything the couple needs without developer help. A test does it for a new venue, using only the screens.
- [x] Changing the brand restyles the preview without a deployment. Saving it restyles the running invitation page too.
- [x] A poor-contrast colour still gives readable text. Tested on 4,096 colours, and measured in the browser for six.
- [x] Staff can manage weddings, but not branding or other staff.

## Next

Phase 3: couple mobile app. Use `brandTokens` for its look, and `assetUrl` in `apps/web/lib/images.ts` shows how picture addresses are made.
