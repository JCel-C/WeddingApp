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

## Next

Phase 2: venue setup and branding. The invitation API exists, but has no buttons yet.
