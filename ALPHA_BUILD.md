# Wedding app: alpha build instructions for Claude Code

"WeddingApp" is a placeholder name. Keep the product name in one config value so it can change.

Whiteboard this comes from: https://claude.ai/artifact/7UM6i52ysSDJgbD1aAzvKC

---

## 0. How to run this (for you, not Claude Code)

1. Install Node.js LTS, pnpm, Git and Docker Desktop. Install Expo Go on a test phone.
2. Create an empty folder, for example `C:\Dev\WeddingApp`. Save this file in it as `ALPHA_BUILD.md`.
3. Open Claude Code in that folder and paste:

   > Read ALPHA_BUILD.md in full. Do Phase 0 only. Before writing code, show me your plan and any question that would change it. When the phase's "Done when" list passes, commit, summarise what you built and how I can try it, then stop.

4. Try the result yourself. Then, for each later phase, start a fresh session and paste:

   > Read CLAUDE.md, ALPHA_BUILD.md and docs/PROGRESS.md. Do Phase N only. Plan first, then build. Run every check in "Done when" and show me the results. Update docs/PROGRESS.md, commit, and stop.

Do one phase at a time. Each one ends in something you can click through.

**You will need, by Phase 7:** a hosted Supabase project, a host for the web app, an Expo account, an Apple Developer account for iPhone testers, and a Google Play developer account for Android store testing. Claude Code should never be given live passwords in chat. Put secrets in `.env.local` yourself.

---

## 1. What the alpha must prove

One real venue, one couple and a small group of guests can complete this chain with nobody retyping anything:

1. The venue sets up its brand, rooms, tables and menus.
2. The venue creates a wedding and invites the couple.
3. The couple, on their phone, picks menu options, adds guests and lays out the room.
4. Guests open a web link, reply, choose a meal and state dietary needs. They install nothing.
5. The couple seats the guests and submits final numbers.
6. The venue prints a correct kitchen sheet and setup sheet.

**The "vegetarian test":** a guest changes their meal to vegetarian. The couple's guest list, the seating plan and the venue's live headcount all show it within 15 seconds, and the next kitchen sheet is correct.

### Users

| User | Where | Signs in? |
|---|---|---|
| Venue admin and staff | Web, desktop first, usable on a phone | Yes |
| Couple (both partners) | Mobile app, iOS and Android | Yes |
| Guest | Mobile web page | No, uses a private link |

### Not in the alpha

Do not build these, or placeholder screens for them: payments other than Phase 8 describes, quotes, budgets, checklists, supplier marketplace, booking calendar, stock control, photo sharing or albums, 3D views, chat, AI features, custom web addresses per venue, separately branded store apps, WhatsApp Business API, offline editing, languages other than English.

If something seems to need one of these, stop and ask.

---

## 2. Standing rules (Phase 0 copies this section into CLAUDE.md)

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

---

## 3. Stack and structure

- **Monorepo:** pnpm workspaces with Turborepo, TypeScript in strict mode
- **Web and API:** Next.js (App Router) with Tailwind
- **Mobile:** React Native with Expo and Expo Router
- **Database, sign-in, file storage:** Supabase (PostgreSQL), run locally in Docker through the Supabase CLI
- **Tests:** Vitest for rules and API, Playwright for web, database tests for RLS
- **CI:** GitHub Actions running lint, typecheck and all tests

```
apps/
  web/        venue console (/venue), guest pages (/i/[token]), API (/api)
  mobile/     couple app
packages/
  core/       types, Zod schemas, business rules (no UI, no database)
  brand/      brand settings -> design tokens for web and mobile
supabase/     migrations, RLS policies, seed data
docs/         PROGRESS.md, DECISIONS.md
```

All commands must work on Windows as well as in CI. Avoid bash-only scripts.

---

## 4. Data model

Refine names if needed, but keep the relationships.

| Table | Key contents |
|---|---|
| `venues` | name, slug, time zone |
| `venue_branding` | logo, cover photo, ceremony and reception photos, primary and accent colours, font (from a fixed list), welcome text |
| `venue_members` | user, venue, role: `admin` or `staff` |
| `rooms` | name, width and length in mm, maximum seated guests |
| `room_obstacles` | room, label (door, pillar, bar), position, size |
| `table_types` | name, round or rectangular, dimensions, seats, quantity owned |
| `menus`, `menu_courses`, `menu_items` | courses in order; items with name, description, dietary tags set by the venue |
| `weddings` | venue, couple names, date, room, menu, RSVP deadline, status |
| `wedding_members` | user, wedding (the couple) |
| `invitations` | pending email invites for venue staff and couples, with expiry |
| `wedding_menu_items` | the items the couple offers their guests, per course |
| `households` | wedding, display name, what they are invited to (ceremony, reception or both), link version, last replied time |
| `guests` | household, name, adult or child, RSVP: `pending`, `attending` or `declined`, dietary tags, allergy text |
| `guest_meal_choices` | guest, course, chosen item |
| `layout_tables` | wedding, table type, label, position, rotation |
| `seat_assignments` | guest, layout table, seat number |
| `final_versions` | wedding, version number, full snapshot, who submitted, when. Never edited |
| `invitation_cards` | per wedding: message, time and address of the ceremony and of the reception, dress code, programme (each line for the ceremony, the reception or both), note |
| `wedding_costs` | wedding, description, quantity, price in cents, due date |
| `wedding_payments` | cost, amount in cents, how and when it was paid, reference; cancelled with a reason, never erased |
| `venue_details` | what the venue publishes to couples and guests: description, address, contact details, parking, accessibility, places to stay, house rules |
| `venue_drafts` | the same, before it is published. Only the venue's team can read it |
| `supply_items` | venue's usual supplies: name, category, quantity rule, spares, supplier name, days to order before |
| `wedding_supplies` | a wedding's own copy of those, or something only it needs; to order, ordered or arrived, and how many were ordered |
| `audit_events` | who changed what and when, without dietary details |

**Wedding status:** `planning` -> `finalised`. The venue can reopen it, returning it to `planning`. Submitting again creates the next version.

### Business rules

1. A layout may use no more of a table type than the venue owns.
2. Tables must sit fully inside the room, and not overlap each other or an obstacle. Rotation counts.
3. Total seats placed can't exceed the room's maximum.
4. A guest has at most one seat, and a seat at most one guest. Only `attending` guests can be seated, and not those invited to the ceremony only.
5. When a guest declines, or is now invited to the ceremony only, their seat, meal choices and dietary details are cleared.
6. Guests can choose only from the items the couple offers.
7. If the couple or venue removes an item guests have chosen, warn first and show how many are affected. Then mark those guests as needing a new choice.
8. After the RSVP deadline, guests see their reply read-only, with a message to contact the couple. The couple can still edit.
9. Submitting final numbers is blocked while any guest is `pending`, or any attending reception guest has no seat or is missing a meal choice. List exactly who and what.
10. While `finalised`, neither the couple nor guests can make changes until the venue reopens the wedding.
11. Money is stored as whole cents, in rand. A cost is late from the day after its due date, in the venue's time zone.
12. The payments towards a cost can't add up to more than the cost, and a cost can't drop below what was paid.
13. A payment is never changed or erased. Only a venue admin can cancel one, with a reason, and it stays in the list.
14. Costs can change while `finalised`. Guests never see them.

### Guest links

- One link per household: `/i/<token>`. The token contains the household ID and link version, signed with a server secret (HMAC). The couple can then copy the same link again, and raising the version cancels the old one.
- Opening a link must never change data, because messaging apps fetch links to build previews.
- The preview shows only the couple's names, the date and the venue. No guest names.
- Send `noindex` and a `no-referrer` policy. Rate-limit requests. Links stop working 30 days after the wedding.
- The couple shares links through the phone's own share sheet, which includes WhatsApp. The app sends no messages itself.

---

## 5. Phases

### Phase 0: Foundations
Set up the monorepo, web app, mobile app, local Supabase, test tools and CI. Create `CLAUDE.md` from section 2, plus `docs/PROGRESS.md`, `docs/DECISIONS.md`, `.env.example` and a README.

**Done when**
- [ ] A clean clone runs by following the README on Windows
- [ ] The web app and the mobile app (in Expo Go) each show a page that reads from the local database
- [ ] Every command in section 2 works, and CI passes

### Phase 1: Accounts, tenancy and data
Create the full schema, RLS policies, sign-in, email invitations and role checks. Seed two venues, each with two weddings, so isolation can be tested. Create venues with a script; there is no public sign-up.

**Done when**
- [ ] Automated tests try to read and write across venues, and across two weddings at the same venue, for every table. All attempts fail
- [ ] Clients cannot write to any table directly
- [ ] Venue staff and couples each reach only their own area
- [ ] Expired and already used invitations are refused

### Phase 2: Venue setup and branding
Venue console: brand settings with live preview, rooms with obstacles, table types, menus, staff invitations, and a weddings list with "create wedding" and "invite couple".

**Done when**
- [ ] A venue admin can set up everything the couple needs without developer help
- [ ] Changing the brand restyles the preview without a deployment
- [ ] A poor-contrast colour still gives readable text
- [ ] Staff can manage weddings, but not branding or other staff

### Phase 3: Couple mobile app
Accept the invitation, see a home screen in the venue's brand, choose which menu items to offer, and manage households and guests. Include paste-a-list import. Home shows the replies so far and what still needs doing.

**Done when**
- [ ] Couples from two different venues see two different brands in the same app build
- [ ] Both partners can sign in and see each other's changes
- [ ] 150 guests can be added and scrolled smoothly
- [ ] Every screen has loading, empty, error and no-connection states

### Phase 4: Guest invitation and RSVP
Branded guest page: details, reply per person, meal choice per course, dietary tags, allergy text and confirmation. Couple app: share links, cancel links, live replies.

**Done when**
- [ ] A guest can reply for a household of four on a small phone without zooming
- [ ] A guest can return through the same link and change their reply before the deadline
- [ ] Altered, cancelled and expired links are refused, and reveal nothing
- [ ] Fetching a link as a preview bot changes no data
- [ ] Pages work with a keyboard and a screen reader

### Phase 5: Layout and seating
Couple app: a to-scale room plan. Add, drag and rotate tables, with the rules from section 4 shown as they work. Then assign guests to seats by tapping a table. Venue console: view the same plan.

Test dragging on a real mid-range Android phone early in this phase, before finishing the rest.

**Done when**
- [ ] Unit tests cover every layout and seating rule, including rotated tables at room edges
- [ ] Invalid positions are clearly shown and cannot be saved
- [ ] 20 tables and 150 guests stay responsive on a mid-range Android phone
- [ ] If both partners edit at once, the later save is refused with a clear message instead of silently overwriting
- [ ] Every action also works without dragging, using a list and buttons

### Phase 6: Final numbers and venue sheets
Couple app: a readiness list and submit. Venue console: live headcount, version history, reopen, differences between versions, and two printable A4 sheets.

- **Kitchen sheet:** totals per dish and course, adults and children, dietary counts, then every guest with a dietary need or allergy by table and seat, with their exact words
- **Setup sheet:** room plan to scale, table labels and seat counts, tables needed by type

Both show the wedding, date, version number, time submitted, and "Confirm all allergies directly before service".

**Done when**
- [ ] Tests prove that, for each course, dish totals equal attending guests
- [ ] Submitting is blocked, with names, for every case in rule 9
- [ ] Older versions never change after the wedding is reopened
- [ ] The sheets print clearly in black and white, with nothing cut off
- [ ] The "vegetarian test" passes as an automated end-to-end test

### Phase 7: Alpha release
Set up staging and alpha environments, error monitoring with personal data removed, database backups, and a way to export and delete a wedding's data. Add a "Send feedback" link and a short privacy notice draft. Produce installable builds with EAS Build, which can build the iPhone app from Windows.

Before deploying, creating accounts, spending money or submitting to a store, list exactly what will happen and wait for approval.

**Done when**
- [ ] The full chain in section 1 has been done on a real iPhone, a real Android phone and a laptop, against the alpha environment
- [ ] A backup has been restored successfully
- [ ] No secrets or privileged keys are in the repo or client bundles
- [ ] Deleting a wedding removes its guests, answers and files
- [ ] `docs/ALPHA_GUIDE.md` tells a venue, a couple and a guest how to take part

### Phase 8: Costs and payments
Added on 2026-12-29 at the owner's request. Build one step at a time, and stop after each.

**Step 1: costs.** The venue lists what the couple owes and records payments it received outside the app. The couple sees the costs, what is paid and what is still owed.

**Done when**
- [ ] Tests prove that totals, part payments, cancelled payments and late costs add up
- [ ] No other venue, couple or guest can see or change a wedding's costs
- [ ] Exporting a wedding includes its costs and payments, and deleting it removes them
- [ ] A wedding with recorded payments can't be deleted until its data has been downloaded

**Step 2: pay in the app.** The couple pays a cost on the payment company's own page. Card details never reach the app, and a payment counts only after our server has checked it with the company. Money goes straight to the venue's own account. Paystack is suggested. Opening accounts and taking real money each need the owner's approval.

**Done when**
- [ ] Tests cover payments that succeed, fail, are abandoned, are repeated or are faked
- [ ] A test payment works on a real phone
- [ ] A venue's payment key is stored encrypted, and is in no export, backup or log

### Phase 9: Supplies
Added on 2026-12-29 at the owner's request.

An admin lists what the venue's weddings usually need. Each new wedding starts with its own copy. Quantities follow the guests who are coming and the tables in the room plan, and staff keep track of what is ordered and what has arrived. Only the venue's team sees it. Suppliers' contact details, purchase orders, emails to suppliers, stock counts and what supplies cost stay out.

**Done when**
- [ ] Tests prove quantities, spares, order-by dates, and the warning when too few were ordered
- [ ] No other venue, and no couple or guest, can see or change a wedding's supplies
- [ ] The dashboard shows late orders, and orders that became too small
- [ ] The supply sheet prints on A4
- [ ] Exporting a wedding includes its supplies, and deleting it removes them

---

## 6. Owner decisions

Claude Code should use the default and carry on, except where it says to stop.

| Decision | Default | Needed by |
|---|---|---|
| Product name and app ID | `WeddingApp`; **stop before the first store build**, because app IDs are hard to change | Phase 7 |
| First alpha venue | Invented seed venue | Phase 7; its real rooms and menus are useful from Phase 2 |
| Launch country | South Africa: `Africa/Johannesburg`, metric, English | Phase 7 |
| Where data is hosted | Local only; **stop before real guest data is stored** | Phase 7 |
| Privacy notice and terms | Draft only; have them reviewed against local law (POPIA in South Africa) | Before real guests |
