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

## Phase 5: Layout and seating (done 2026-12-28)

Built: a room plan to scale in the couple's app, with an editor to add, drag, turn, rename and remove tables, and seating by tapping a table. The venue sees the same plan and who sits where. Home lists missing tables and seats.

**Done when**
- [x] Unit tests cover every layout and seating rule, including rotated tables at room edges. In `packages/core/src/layout.test.ts`.
- [x] Invalid positions are clearly shown and cannot be saved. In `plan.spec.ts`, and in `plan-api.spec.ts` for the server.
- [x] 20 tables and 150 guests stay responsive on a mid-range Android phone. Dragging felt smooth on the owner's phone, a Samsung Galaxy A05s. The owner then found the plan took too much of the screen, so each view now fills it, tested at 360 by 640 pixels. In a browser at a quarter of the normal processor speed, dragging among 20 tables held 60 frames a second. They then tried the new screens with 150 guests on their phone, and confirmed that they are easier to use and scroll smoothly.
- [x] If both partners edit at once, the later save is refused with a clear message.
- [x] Every action also works without dragging, using a list and buttons.

## Phase 6: Final numbers and venue sheets (done 2026-12-28)

Built: in the couple's app, a list of exactly who and what is missing, and submitting. In the console, live numbers, every submitted version, what changed between versions, reopening, a kitchen sheet and a setup sheet. A table's seats now show dishes and dietary needs.

**Done when**
- [x] Tests prove that, for each course, dish totals equal attending guests. `packages/core/src/final.test.ts` checks this on 2,000 made-up weddings.
- [x] Submitting is blocked, with names, for every case in rule 9. In `final.test.ts`, and in `apps/web/e2e/final.spec.ts` for the server.
- [x] Older versions never change after the wedding is reopened. In `final.spec.ts`.
- [x] The sheets print clearly in black and white, with nothing cut off. `final.spec.ts` checks A4 pages with 150 guests, long names and the longest allergy text, and the PDFs were looked at. **Not yet printed on paper.**
- [x] The "vegetarian test" passes as an automated end-to-end test. In `final.spec.ts`.

## Phase 7: Alpha release (stage 1 of 3 done 2026-12-28)

Stage 1 built, on this computer only: exporting and deleting a wedding, error reports without personal data, "Send feedback", a draft privacy notice, backup and restore, settings for staging, alpha and phone builds, and a check for secrets.

**Done when**
- [ ] The full chain has been done on a real iPhone, a real Android phone and a laptop, against the alpha environment. **Needs stages 2 and 3.**
- [ ] A backup has been restored successfully. `pnpm test:backup` proves it on a temporary database. **Still to do with the alpha environment.**
- [x] No secrets or privileged keys are in the repo or client bundles. `pnpm check:secrets`, also in CI.
- [x] Deleting a wedding removes its guests, answers and files. `supabase/tests/delete-wedding.test.ts` checks every table, and `apps/web/e2e/wedding-data.spec.ts` checks the whole path. Weddings have no files of their own.
- [x] `docs/ALPHA_GUIDE.md` tells a venue, a couple and a guest how to take part. Its addresses are filled in at stage 2.

Also done on 2026-12-29, at the owner's request: the app's own pages, icon and sign-in screens have the look of Nodes & Notions. Venues' brands still replace it for couples and guests, tested in `setup.spec.ts` and `couple-app.spec.ts`.

## Phase 8: Costs and payments (step 1 of 2 done 2026-12-29)

Built: in the console, a costs page for each wedding, with due dates, recorded payments and cancelling. In the couple's app, a Costs screen, and the next amount due on Home. Nothing is paid through the app yet.

**Done when**, in `apps/web/e2e/costs.spec.ts` unless noted:
- [x] Tests prove that totals, part payments, cancelled payments and late costs add up. `packages/core/src/costs.test.ts` checks this on 2,000 made-up weddings.
- [x] No other venue, couple or guest can see or change a wedding's costs. Reading is also covered by `supabase/tests/isolation.test.ts`.
- [x] Exporting a wedding includes its costs and payments, and deleting it removes them. Also in `supabase/tests/delete-wedding.test.ts`.
- [x] A wedding with recorded payments can't be deleted until its data has been downloaded.

## Dashboards (done 2026-12-29, asked for by the owner)

- The venue lands on totals, what needs attention and its next weddings. Tested in `packages/core/src/dashboard.test.ts` and `apps/web/e2e/dashboard.spec.ts`.
- The dashboard shows which rooms and tables are free on any date, and admins set up rooms, tables, menus, brand and team in one admin area. Tested in the same two files, and in `apps/web/e2e/setup.spec.ts`.
- The couple's home shows a countdown, and a tile for each part of the wedding. Tested in `apps/web/e2e/couple-app.spec.ts`.

## The invitation (done 2026-12-29, asked for by the owner)

- Guests open a designed invitation with the couple's message, the time, the address with a map link, what to wear, the programme, a note and a calendar file. The reply is below it.
- The couple writes it under **Invitation** in the app, and can see it as a guest.
- Tested in `apps/web/e2e/invitation.spec.ts`, `apps/web/e2e/guest.spec.ts` and `packages/core/src/invitation.test.ts`.

## Phase 9: Supplies (done 2026-12-29)

Built: usual supplies in the admin area, a supply list for each wedding with orders and arrivals, a supply sheet to print, and alerts on the dashboard.

**Done when**, in `apps/web/e2e/supplies.spec.ts` unless noted:
- [x] Tests prove quantities, spares, order-by dates, and the warning when too few were ordered. Also in `packages/core/src/supplies.test.ts`.
- [x] No other venue, and no couple or guest, can see or change a wedding's supplies. Reading is also covered by `supabase/tests/isolation.test.ts`.
- [x] The dashboard shows late orders, and orders that became too small. Also in `packages/core/src/dashboard.test.ts`.
- [x] The supply sheet prints on A4. Checked in a browser and as a PDF, not yet on paper.
- [x] Exporting a wedding includes its supplies, and deleting it removes them. Also in `supabase/tests/delete-wedding.test.ts`.

## Venue details (done 2026-12-29, asked for by the owner)

- Admins write the venue's description, address, contact details, parking, accessibility, places to stay and house rules, check a preview, and publish.
- Couples see them in their app under **Your venue**, and guests on the invitation.
- Tested in `apps/web/e2e/venue-details.spec.ts`, `packages/core/src/venue-details.test.ts` and `supabase/tests/isolation.test.ts`.

## Ceremony and reception (done 2026-12-29, asked for by the owner)

- The couple invites each household to the ceremony, the reception or both. Each part has its own time and address, and each line of the programme is for one part or both.
- Guests see only their part. Ceremony-only guests need no meal or seat, and the venue sees the two counts apart.
- Tested in `apps/web/e2e/parts.spec.ts` and in the tests of `packages/core`.

## Guest list by reply (done 2026-12-29, asked for by the owner)

- The couple's **Guests** screen can show only guests who haven't replied, who replied, who are coming or who aren't, each with a count. It works together with the search.
- Tested in `apps/web/e2e/couple-app.spec.ts` and `packages/core/src/guests.test.ts`.

## New look (done 2026-12-30, asked for by the owner)

- The console has a side menu, one kind of page head, cards with icons, clear lists and a wedding page in two columns. On a phone the menu is at the top.
- The couple's app has a bar at the bottom, a banner with their names and the countdown, icons, softer cards, and quieter buttons for what matters less.
- What is still to do now comes before the tiles on the couple's home.
- No feature, rule or stored data changed. The bar is tested in `apps/web/e2e/couple-app.spec.ts`.

## The invitation with doors (done 2026-12-30, asked for by the owner)

- Guests open two doors with the couple's initials onto the venue's cover photo or a drawn garden. Below are a message card, a countdown in a wreath, photos of the ceremony and reception, a timeline, and small pictures for the details.
- Admins add the two new photos under **Admin > Brand**, and see an example of the whole invitation there.
- Tested in `apps/web/e2e/doors.spec.ts`, `apps/web/e2e/photos.spec.ts`, `apps/web/e2e/guest.spec.ts`, `apps/web/e2e/invitation.spec.ts` and `packages/core/src/invitation.test.ts`.
- Not yet checked by hand: how smoothly the doors open on a real phone, and real photos.

## Feedback copy (built 2026-12-29, not yet used online)

- `pnpm feedback:build` and `pnpm feedback:start` open a separate copy to named people. See `docs/FEEDBACK.md`.
- Tried on this computer: the venue, couple and guest parts, and ways to get in without permission. The real Cloudflare tunnel hasn't been tried yet.

## Next

Phase 7, stage 2: go online with invented data. It needs the owner's approval, accounts and decisions listed in [RELEASE.md](RELEASE.md).

Phase 8, step 2: paying in the app. It needs the owner's approval, and a Paystack account in test mode.
