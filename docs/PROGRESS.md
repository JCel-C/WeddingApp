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

The mobile sign-in was tried on a real phone on 2026-12-28.

## Phase 2: Venue setup and branding (done 2026-12-28)

Built: the venue console, with weddings, rooms, tables, menus, brand and team. The couple's invitation page uses the venue's brand.

**Done when**, all in `apps/web/e2e/setup.spec.ts` and `venue-api.spec.ts`:
- [x] A venue admin can set up everything the couple needs without developer help. A test does it for a new venue, using only the screens.
- [x] Changing the brand restyles the preview without a deployment. Saving it restyles the running invitation page too.
- [x] A poor-contrast colour still gives readable text. Tested on 4,096 colours, and measured in the browser for six.
- [x] Staff can manage weddings, but not branding or other staff.

## Phase 3: Couple mobile app (done 2026-12-28)

Built: accepting an invitation, a home screen in the venue's brand, choosing dishes, households and guests, and paste-a-list import. Home shows the replies so far and what still needs doing.

**Done when**, all in `apps/web/e2e/couple-app.spec.ts`, which runs the real app in a phone-sized browser:
- [x] Couples from two different venues see two different brands in the same app build.
- [x] Both partners can sign in and see each other's changes. An older copy can't overwrite a newer one.
- [x] 150 guests can be added and scrolled smoothly. Scrolling held 60 frames a second in a browser with the processor slowed four times. **Not yet checked on a real phone.**
- [x] Every screen has loading, empty, error and no-connection states.

`couple-api.spec.ts` checks that nobody else can change a couple's wedding, and that nothing changes once it is finalised.

## Phase 4: Guest invitation and RSVP (done 2026-12-28)

Built: the branded guest page with replies, dishes, dietary needs, allergy text and a confirmation. In the couple's app: share and cancel links, live replies, and editing guests' answers.

**Done when**, in `apps/web/e2e/guest.spec.ts` unless noted:
- [x] A guest can reply for a household of four on a small phone without zooming. Tested at 320 pixels wide.
- [x] A guest can return through the same link and change their reply before the deadline. After it, the reply is read-only.
- [x] Altered, cancelled and expired links are refused, and reveal nothing.
- [x] Fetching a link as a preview bot changes no data.
- [x] Pages work with a keyboard and a screen reader. A test replies using only the keyboard, and an automated scan finds no problems. **Not yet tried with a real screen reader.**

Sharing, cancelling and live replies are in `couple-app.spec.ts`.

## Next

Phase 5: layout and seating. A reply that changes to "not coming" already clears the seat, in the database.
