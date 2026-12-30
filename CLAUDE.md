# WeddingApp

Alpha of a white-label wedding app for venues, couples and guests. `ALPHA_BUILD.md` is the full brief: scope, data model, business rules and phases. `docs/PROGRESS.md` says what is done.

## Standing rules

**Working style**
- Build only the current phase. Prefer the simplest thing that meets "Done when".
- Use current stable versions. Check official docs before using a library's API instead of relying on memory.
- Ask before adding a paid service, a new framework, or anything that changes section 3 or 4.
- Never weaken or delete a test to make it pass. Report failures plainly.
- Record decisions that aren't in this file in `docs/DECISIONS.md`, one short entry each.

**Tenancy and access**
- Every venue-owned row carries `venue_id`. Every wedding-owned row carries `venue_id` and `wedding_id`. Use composite foreign keys so a child row can't point to another venue's parent.
- Row Level Security is on for every table, denying by default.
- Browser and mobile clients may read through RLS, but not write tables directly. All writes go through server API routes that check the session, the role, the tenant and the business rules.
- The privileged database key is used only on the server. It must never reach a client bundle.
- Take the tenant from the signed-in user's membership or the verified guest link, never from an ID in the request alone.

**White label**
- Branding is data, never code. No `if (venue === ...)` anywhere.
- All couple and guest screens take colours, logo, font and wording from the venue's brand settings.
- Check text contrast (WCAG AA) when a brand colour is saved. If it fails, pick a readable text colour automatically.

**Correctness**
- Business rules live as pure functions in `packages/core`, with unit tests, and are shared by web, mobile and API.
- Store lengths as whole millimetres. Store timestamps in UTC and show them in the venue's time zone. Store the wedding date as a plain date.
- Validate all input with shared Zod schemas, on the server as well as the client.

**Privacy and safety**
- Dietary answers can reveal health or religion. Treat them as sensitive: collect only what the kitchen needs, show them only to that couple and that venue, and keep them out of logs, analytics and error reports.
- Show guests' allergy text word for word. Never infer that a dish is safe for an allergy, and never reword or summarise the text.
- Use invented data only in development, tests and screenshots.

**Commands that must always work:** `pnpm dev`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, `pnpm db:reset`

## Notes

- "Section 3" and "section 4" above mean those sections of `ALPHA_BUILD.md`.
- The product name is set only in `packages/core/product.json`.
- The web app runs on port 3100, and its end-to-end tests on 3101.
- Root scripts read the local database settings from the Supabase CLI and pass them to the apps, so no `.env` file is needed locally.
- New tables are not exposed automatically: each migration must enable RLS and grant what clients may read.
- Database tests are in `supabase/tests`, and run as real API clients. Add each new table to the `access` list in `isolation.test.ts` and give it seed rows for every venue and wedding.
- After a migration, run `pnpm db:reset` and `pnpm db:types`.
- API routes use `respond`, `readBody` and `requireUser` from `apps/web/lib/api.ts`. Read through the person's own client first, so RLS checks the tenant, and use `adminClient` only for the write.
- Writes that belong together go in one database function that only `service_role` may call.
- Console routes use `requireVenue` or `recordRoutes` from `apps/web/lib/venue-api.ts`. Add every new one to the list in `apps/web/e2e/venue-api.spec.ts`.
- Couple routes use `requireCouple` from `apps/web/lib/couple-api.ts`. Add every new one to the list in `apps/web/e2e/couple-api.spec.ts`. Their database functions start with `private.open_wedding`, which refuses changes to a finalised wedding.
- In the mobile app, all text uses `Txt`, colours come from `useTheme`, reads use `useLoad` with `Waiting`, and API calls use `callApi`. Give every new screen a row in the `screens` list in `apps/web/e2e/couple-app.spec.ts`.
- The mobile app runs in a browser only for the end-to-end tests, on port 3102, and in the feedback copy.
- The feedback copy (`scripts/feedback.mjs`) uses ports 3200, 3201 and 54520 to 54529, and keeps its keys in `.feedback`. Don't print them. If the couple's app needs a new kind of database request, allow it in `isDatabase` in `scripts/feedback-gateway.mjs`.
- Guests have no session. Guest routes use `findGuestInvitation` and `allowRequest` from `apps/web/lib/guest-links.ts`, and save through `save_reply`. Guests' answers are always written by `private.save_answers`.
- What guests see is `Invitation` in `apps/web/app/i/invitation.tsx`, for both the real link and the couple's preview. Closed doors cover it (`doors.tsx`), so tests either ask for reduced motion, which takes them away, or open them first with **Open invitation**. Its drawings are ours, in `flora.tsx`, `garden.tsx` and `pictures.tsx`, and use only the venue's two colours.
- The venue's photos on the invitation go through `photosFor`, so guests never get a photo of a part they aren't invited to. Admins see an example at `/invitation-preview/[slug]`, which is the same `Invitation`.
- Test the guest page at 320 pixels wide, and scan every new state with axe in `apps/web/e2e/guest.spec.ts`.
- A household's `invited_to` is `both`, `ceremony` or `reception`. Whoever counts meals, seats or supplies must leave out ceremony-only guests, with `isFed`. What a guest sees goes through `dayParts` and `programmeFor`, and never mentions the part they aren't invited to.
- Room plans: read with `planColumns` and `toPlan`, and check with `layoutProblems`, all from `packages/core`. A table's position is its middle.
- Screen readers skip `PlanCanvas`, so every screen that shows it also needs a list of the tables. Give each view the whole screen with `Tabs`, and check it at 360 by 640 pixels.
- Anything about a whole wedding (what is missing, totals, sheets, changes) reads a snapshot, through `readSnapshot` in `apps/web/lib/snapshot.ts` and the functions in `packages/core/src/final.ts`. Submitted versions never change, so `snapshotSchema` must keep reading old ones.
- Printed sheets use `Sheet`. Check them with the print test in `apps/web/e2e/final.spec.ts`, and look at the PDF too.
- Database functions raise `UE404` or `UE409` with a message written for people. The API passes those on.
- Error reports go only through `cleanReport` in `packages/core/src/reports.ts`, which keeps what is known to be safe and drops messages. Never call Sentry anywhere else. `apps/web/e2e/reports.spec.ts` records what is really sent.
- Whatever belongs to a wedding must go when it is deleted. `supabase/tests/delete-wedding.test.ts` finds tables by their `wedding_id`. If weddings ever get files, `delete_wedding` must remove those too. `export_wedding` must include anything new.
- `packages/core/src/privacy.ts` is the privacy notice for the web and the app. Change it with any change to what is collected, shared or kept.
- The app has two looks in `packages/brand`. `houseTokens` is the brand of Nodes & Notions, who make the app: the console and every page where no venue is known. `neutralTokens` is what a venue's own colours sit on. Nothing of the house look may show on couple or guest screens of a venue.
- Page titles are plain `h1` elements: `globals.css` gives them the weight, spacing and capitals of the current look.
- Venues land on the dashboard at `/venue/[slug]`, and its rules are in `packages/core/src/dashboard.ts`. The couple's home is made of `Tile`s, whose accessible name also says how things stand.
- Rooms, tables, menus, brand and team form the admin area (`setup`, `branding` and `team` in `canManage`), for admins only. A new page there also needs a link in the `admin` list in `apps/web/app/venue/[slug]/layout.tsx`.
- Money is whole cents. Read costs with `costColumns` and `costsOverview`, show amounts with `formatRand` and read typed ones with `parseRand`, all from `packages/core/src/costs.ts`. Payments are never changed or erased, only cancelled.
- Venue details: read with `toVenueDetails`. Couples and guests get only `venue_details`, which is what was published. Never show them `venue_drafts`. Guests go to `weddingAddress`: the couple's address, or else the venue's.
- Supplies: read with `weddingSupplyColumns` and `suppliesOverview` from `packages/core/src/supplies.ts`. A trigger gives each new wedding a copy of the venue's usual list, so a test that needs an empty list must not add usual supplies first. Couples and guests never see them.
- Every printed page is a `Paper`, in `apps/web/app/venue/[slug]/paper.tsx`. `Sheet` is one for a submitted version.
- Hosted settings live in `.env.staging` and `.env.alpha`, which only the owner fills in. Don't open or print them. `docs/RELEASE.md` has the steps.
- Browser tests that change data use `makeVenue`, so the sample venues stay as they are.
- If `pnpm install` hangs on Windows, stop `pnpm dev` first: it can lock files in `node_modules`.
- Don't run `pnpm test` and `pnpm test:e2e` at the same time: they share one database.
- Console pages start with `PageHead` and are made of `Panel`s, with `Figures`, `Pill` and `LinkButton`, all from `apps/web/app/venue/[slug]/console.tsx`. A link's name is only the record's name, not the details beside it.
- Icons are line drawings in `packages/brand/src/icons.ts`, shown with `Icon` in either app. They never replace words.
- In the mobile app, `Button` is `quiet` for a second choice and `removes` for taking something away. Lists that open things are `Row`s in `Rows`. The bar at the bottom is `apps/mobile/src/bar.tsx`: a screen with it must not add space for the phone's own buttons (`useHasBar`).
- Don't fade a change of state: axe and people both catch text halfway through it.
