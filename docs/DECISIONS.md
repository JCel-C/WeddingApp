# Decisions

Choices that aren't in `ALPHA_BUILD.md`. Newest last.

## 2026-12-28: TypeScript 6.0, not 7
typescript-eslint and eslint-config-next support TypeScript below 6.1, and Expo SDK 58 expects 6.0. Move up when they do.

## 2026-12-28: ESLint 9, not 10
The React, import and accessibility plugins used by the Next.js and Expo configs don't declare support for ESLint 10. npm marks version 9 as deprecated, so move up when they do.

## 2026-12-28: React and React Native follow Expo
React 19.3.0 and React Native 0.88.2 are the versions Expo SDK 58 requires. The web app uses the same React version, so the repo has only one.

## 2026-12-28: Web app on port 3100
Port 3000 is often taken by other tools.

## 2026-12-28: Local settings come from the Supabase CLI
Root scripts pass the local URL and publishable key to the apps, so there is no `.env` file to copy or let go stale. The secret key is not passed on.

## 2026-12-28: The phone finds the database through Expo
In development the mobile app replaces `127.0.0.1` with the address it loaded the app from. Nobody has to look up their computer's IP address. This doesn't work with Expo's tunnel mode.

## 2026-12-28: Database access tests use the real API
They use supabase-js with the same key as the apps, so they test what a client can actually do, including grants as well as RLS.

## 2026-12-28: Tables are not exposed automatically
`auto_expose_new_tables` is off, so a table without explicit grants can't be reached by clients.

## 2026-12-28: Some local Supabase services are off
Edge functions and log analytics aren't used, and leaving them out makes startup lighter.

## 2026-12-28: `app_status` is temporary
It exists to prove both apps can read the database. Phase 1 can drop it once real tables replace it.

## 2026-12-28: CI reserves the Supabase ports
Linux can give ports 32768 to 60999 to outgoing connections, which includes Supabase's local ports. One CI run failed because 54324 was taken, so CI reserves 54320 to 54329 first.

## 2026-12-28: `app_status` and its tests are gone
Phase 1 dropped the temporary table. The isolation tests now cover every real table, including the read-only checks it had.

## 2026-12-28: What couples can read
Their own wedding, and their venue's details, branding, rooms, table types and menus. Not the venue's staff list, invitations or audit events.

## 2026-12-28: Accounts exist only through invitations
Public sign-up is off. The server creates the account when an invitation is accepted. The link proves the person owns the address, so there is no second confirmation email.

## 2026-12-28: Invitation links
Links last 7 days, and only a hash of the token is stored. Inviting the same address again to the same place cancels the earlier link. Someone who is already a member keeps their current role.

## 2026-12-28: Couples accept on the web, then use the mobile app
The emailed link opens a web page. Accepting inside the app belongs to Phase 3.

## 2026-12-28: The app sends its own email over SMTP
It uses nodemailer, and locally the mail goes to Supabase's test inbox. Phase 7 needs an email provider, which is an owner decision.

## 2026-12-28: The web session cookie is hidden from page scripts
Only the server uses it. The mobile app sends its access token to the API instead.

## 2026-12-28: API routes are tested through Playwright
The tests call the built app over HTTP, so cookies, origin checks and redirects are real. Vitest covers the shared rules and the database.

## 2026-12-28: Staff can edit rooms, tables and menus
The brief bars staff only from branding and other staff, so everything else in the console is open to them. Changed on 2026-12-29: see “Availability and the admin area”.

## 2026-12-28: Text colours are worked out, not stored
`brandTokens` in `packages/brand` picks a readable text colour for each brand colour every time, for web and mobile. A pale main colour is not used for headings.

## 2026-12-28: Fonts
Plain, Playfair Display, Lora and Montserrat, served from our own site through Fontsource. The list is in `packages/brand` and in a database check, so change both.

## 2026-12-28: Venue pictures
The server redraws each picture as WebP, which removes hidden details such as location. They sit in a public storage bucket, because guests don't sign in. SVG is refused, because it can carry scripts.

## 2026-12-28: Rooms and menus are saved whole, with a version number
A save based on an older version is refused. Dishes keep their IDs, so renaming one keeps guests' choices.

## 2026-12-28: Removing dishes, and changing a wedding's menu
Both warn with the number of guests affected, then clear those choices. A guest with no choice for a course is one who needs to choose. Neither is allowed while a wedding is finalised.

## 2026-12-28: Numbers that a room plan relies on
A venue can't own fewer tables, or have fewer seats at one, than a wedding already uses. A wedding's room can't change once tables are placed. Resizing a room or table that is in use is allowed, so Phase 5 must recheck existing plans.

## 2026-12-28: The last day to reply
The venue picks a date, and replies close at the end of that day in the venue's time zone.

## 2026-12-28: The phone app is tested in a browser
`react-native-web`, Expo's own browser renderer, draws the real app for Playwright. It is a development dependency, and the browser version is built only when `BUILD_FOR_TESTS` is set. It can't show how a real phone scrolls, or how its keyboard behaves.

## 2026-12-28: Couples accept invitations by pasting the link
The emailed link opens the web page, where they can also accept. In the app they paste it. Opening the app straight from the link needs a real web address, so it waits for Phase 7.

## 2026-12-28: Partners see changes when a screen opens
Each screen reloads when it is opened, returned to or pulled down, and when the app comes back to the front. A household has a version number, and a save based on an older version is refused.

## 2026-12-28: Households are saved whole
Removing a guest, or a whole household, removes their replies and choices. A wedding can have up to 1,000 guests.

## 2026-12-28: Pasted guest lists
One line is one household. The app never guesses a surname, shows how it read the list before saving, and points out repeated names without blocking them. An import is saved whole or not at all.

## 2026-12-28: A guest who isn't coming loses their seat and meals
The database does this itself, so it holds whoever makes the change.

## 2026-12-28: Guest links
A link holds the household ID and link version, signed with `GUEST_LINK_SECRET`. Changing the secret cancels every link. Every link that doesn't work gets the same page, whatever the reason. The API returns only the path, and the app adds the web address it already uses, so links also open on a phone during development.

## 2026-12-28: Counting requests
Counts are kept in the database, so they hold with several servers and need no extra service. Addresses are scrambled first, and counts older than a day are cleared from time to time. Opening a link raises a count, but never touches wedding data. The host in front of the app must set `X-Forwarded-For` itself; check this in Phase 7.

## 2026-12-28: Replies
- A household can reply for some people and return for the rest. Everyone who is coming needs a dish for each course that has any.
- Someone who isn't coming keeps no dietary details, because the kitchen doesn't need them.
- Without a last day to reply, replies close after the wedding day.
- The couple can edit meals, dietary needs and allergy text at any time before the numbers are final, because late guests are told to contact them.
- Allergy text is stored and shown exactly as typed.

## 2026-12-28: Live replies
The home and guest screens load again every 10 seconds while open. That meets the 15-second goal without keeping a connection open.

## 2026-12-28: Pictures come from our own address
The web app passes venue pictures on from storage, so they load wherever the page does.

## 2026-12-28: Accessibility checks
`@axe-core/playwright`, a development dependency, scans the guest page in every state. It finds only some problems, so try a real screen reader before the alpha.

## 2026-12-28: Room plans
- A table's position is its middle, and it turns clockwise around it. Dragging uses a 5 cm grid.
- The rules check tabletops, and tables may touch. Space for chairs isn't checked, because the brief has no rule for it.
- A plan is saved as a whole, with the version it started from. If the plan has changed since, the save is refused.
- The API checks the plan with the shared rules, then hands the room and tables it used to `save_layout`. The database refuses the save if the venue has changed them since.
- A venue can still change a room or table that a plan uses. The couple and the venue then see what no longer fits. Phase 6 must not accept final numbers while a plan has problems.
- The plan and its controls each get the whole screen, with tabs to switch between them, and so do a table's guests and its seats. Sharing one screen left too little room on a real phone.
- The app draws the plan with ordinary views, so it needs no drawing package. While a table is dragged, the screen redraws only when a problem comes or goes.

## 2026-12-28: Seats
- Each seat is saved at once. The app sends where it last saw the guest, so only real clashes are refused and both partners can seat guests together.
- Removing a table that has seated guests asks first, with the number of guests.

## 2026-12-28: Final numbers
- One database function, `wedding_snapshot`, describes a whole wedding. The readiness list, the venue's live numbers and the submitted versions all use it. A submission is refused if anything changed after it was checked.
- Besides rule 9, submitting is blocked while a room plan has problems, there is no room or menu, a course has no dishes, or nobody is coming. Without these, the sheets would be wrong or empty.
- Staff can reopen a wedding, because they do everything except branding and managing staff.
- A version keeps guests' names and dietary answers, so a sheet can be printed again exactly. They are deleted only with the wedding. Decide in Phase 7 how long to keep them.
- Changes are listed against the version before, or any earlier one that is chosen.

## 2026-12-28: Printed sheets
- They are ordinary pages printed by the browser, so they need no PDF package. The heading repeats on every page, because loose pages get mixed up.
- The room is drawn at the largest usual scale that fits, such as 1:100. That is exact only when printed at 100%.
- A sheet says so if a newer version exists, or if the wedding was reopened after it.

## 2026-12-28: Live numbers for the venue
The wedding page loads its data again every 10 seconds while it is visible, like the couple's app.

## 2026-12-28: Exporting and deleting a wedding
- Only venue admins can do either. Deleting needs the couple's names typed out, and the database checks them.
- Deleting is immediate and permanent. It also removes the couple's sign-ins, unless they are used for another wedding or a venue. A record stays that a wedding was deleted, without names.
- The export is one JSON file with everything the app holds. Each export is recorded.
- Weddings have no files of their own, only venues do. A test fails if a new kind of file storage is added without deleting it too.
- Backups still hold a deleted wedding until they are deleted themselves.

## 2026-12-28: Error reports
- Reports go to Sentry, with every automatic feature off. A new report is built from a short list of safe facts, instead of removing what looks personal.
- Error messages are dropped, because they can quote an answer. Only a database code is kept.
- Crashes in the phone's own code are not reported, because those reports would skip the cleaning.
- Without a Sentry address, nothing loads and nothing is sent. This is so locally.
- Source maps are not uploaded yet, so phone and browser reports name a place in the built code. Uploading needs an account.

## 2026-12-28: Backups
- `pnpm backup` saves the rows, sign-ins and pictures. The tables come from the migrations, so both sides must have the same ones.
- A backup can only be restored into an empty environment, so it can never overwrite anything. Everything is read back and compared.
- Backups are not encrypted. Keep them on an encrypted disk.

## 2026-12-28: Release settings
- The app ID is empty in `packages/core/product.json` until the owner chooses it, and installable builds refuse to start without it.
- Staging gets its own app ID and name, so both apps fit on one phone.
- The icon was a neutral placeholder, replaced on 2026-12-29.
- Vercel replaces `X-Forwarded-For` itself, so the guest limits can trust it: <https://vercel.com/docs/headers/request-headers>.

## 2026-12-28: Android first
The owner has no iPhone to test with, so the alpha starts on Android and the web, without an Apple Developer account. The iPhone part of Phase 7's "Done when" stays open.

## 2026-12-29: The app's own look
- The console and all pages without a venue use the brand of Nodes & Notions, who make the app. Venues' brands still decide how their couples and guests see it, and the makers' name and icon stay off those pages.
- Their guide offers two palettes. Option 1 is used: navy, charcoal, soft grey and cream, with teal only for links. Option 2 has no teal, though its text calls teal the main accent.
- The guide's font, Avenir, needs a paid licence to use in an app. Nunito Sans is free and stands in for it.
- The logo was traced from the picture in the guide. Replace `apps/web/public/brand` and `apps/mobile/assets` if an original vector file turns up.
- New venues start with navy and charcoal until they set their own colours. Existing venues keep theirs.

## 2026-12-29: Costs and payments
- The owner added payments to the brief as Phase 8. Step 1 only records money received outside the app.
- Every payment belongs to one cost, so it is always clear what was paid for. A transfer that covers two costs is recorded as two payments.
- Payments are cancelled with a reason instead of changed. Staff may record them, and only admins cancel them.
- The form makes each payment's ID, so sending it twice records it once.
- Costs aren't part of the final numbers, and can change after those are in.
- Deleting a wedding with recorded payments needs a download taken after the last change to them, because a venue may have to keep records of money.
- Amounts that could mean two things, such as "1.500", are refused instead of guessed.
- The app shows costs, not tax invoices, and has no VAT.

## 2026-12-29: Dashboards
- The venue lands on a dashboard, and the list of weddings moved to `/weddings`. The couple's home became a dashboard instead of getting another screen.
- Missing final numbers need attention from 14 days before the wedding.
- Money that is owed for past weddings still counts. Missing rooms, menus and invitations don't, once the day has passed or the numbers are in.
- There are totals and progress bars, but no charts: a venue has too few weddings for a trend to mean much.

## 2026-12-29: Availability and the admin area
- The owner asked for an admin console, so rooms, tables and menus are now for admins only, together with the brand and the team. `canManage` decides this.
- What is free on a date is worked out from the weddings on it: the rooms they have, and the tables their couples have placed. Nothing extra is stored.
- This isn't a booking calendar: it shows one date, and holds or blocks nothing. Two weddings may share a room or plan too many tables together, and the dashboard then says so in red.
- Couples who haven't placed tables are named, because the free tables would otherwise look like more than they are.

## 2026-12-29: The invitation
- The owner approved storing more for each wedding: a message, the start time, the address, what to wear, a programme and a note. The couple writes them in the app, and all are optional.
- The design is one for all venues, and takes every colour and the font from the venue. The venue's cover photo fills the arch at the top.
- Movement is only CSS. People who ask their device for less movement see everything at once.
- The couple previews through a signed link that works for an hour and shows no guest, so they can't reply for a guest by accident.
- Once the final numbers are in, the invitation can't change either, as rule 10 says. The venue can reopen the wedding.
- The address opens in Google Maps only when a guest taps it. No map is loaded into the page.

## 2026-12-29: Supplies come next
The owner chose a supply list for each wedding as the next phase. Suppliers' contact details, purchase orders and a marketplace stay out.

## 2026-12-29: Supplies
- Each new wedding gets a copy of the usual list. Changing the usual list later never alters a wedding, because something may already be ordered.
- A quantity counts only guests who said yes. The page says how many still have to reply.
- Spares are added before rounding up, and rounding happens once, so the number is always enough and never more than one too many.
- The list warns when too few were ordered, but not when there are too many, because suppliers often sell in boxes.
- Supplies can change after the final numbers are in, unlike the couple's own choices, because that is when most are ordered.
- Something already ordered can't be removed until it is changed back to "To order".

## 2026-12-29: Venue details
- The owner approved storing a description, address, contact details, parking, accessibility, places to stay and house rules for each venue. All are optional.
- The admin saves a draft, checks it and publishes it. The draft has its own table, because couples can read whole rows of what is published.
- Publishing names the version that was checked, so a change by someone else in between is never published unseen.
- Guests see the couple's own address first. The venue's address is used when the couple left theirs empty.
- To take everything down, an admin empties the fields and publishes again.
- The name, logo, colours, cover photo and welcome text stay under Brand, and still change as soon as they are saved.

## 2026-12-29: Ceremony, reception or both
- The owner approved one choice for each household, because a household shares one link and one reply. Everyone starts on both.
- Ceremony-only guests reply yes or no. They get no meal, dietary questions or seat, and the venue sees a separate ceremony count.
- The invitation splits into a ceremony and a reception only once the couple fills in a time or an address for the reception. Until then it stays as it was.
- A guest's page never mentions the part they aren't invited to. The couple's message and note go to everyone, and the app says so.
- `households.invited_to` is optional when saving, so an older copy of the app doesn't change it. Versions submitted before this count everyone as invited to both.

## 2026-12-29: A copy for feedback from elsewhere
- Before there is a name, a domain or accounts, people elsewhere try a separate copy on the owner's computer, through a free Cloudflare quick tunnel. `docs/FEEDBACK.md` has the steps.
- It never shares the development database, because that one has a public password, the usual local keys and the owner's own data.
- Everything is on one address, because Cloudflare's email check works per address and the couple's app can't pass it on a second one.
- The couple's app runs in a browser there, as in the automated tests. Real testers of the phone app still need an installed build.

## 2026-12-30: A new look for the console and the couple's app
- The owner asked for a modern, professional look. Colours, fonts and light capital titles still follow the brand guide, and couples still see only their venue's own look.
- On a wide screen the console has its menu at the side. A wedding's page has the numbers and the room plan on the left, and costs, supplies, the couple and details beside them.
- The couple's app has a bar at the bottom with its five main parts. The room plan, tables and forms hide it, because they need the whole screen.
- Two tokens were added. `control` is the edge of a field, at least 3 to 1 against its background. `tint` is a light wash of the main colour, and falls back to the background if text on it would be hard to read.
- The icons are our own line drawings in `packages/brand/src/icons.ts`, shared by both apps. The phone app draws them with `react-native-svg`, which is free and part of Expo.
- A change of state, such as which menu item is open, has no fade, because text is hard to read halfway through one.

## 2026-12-30: The invitation opens like doors
- The owner liked a designer's animated invitation and chose our own version of the idea. Every drawing is ours, and none of theirs is used.
- The drawings are code, coloured by the venue's two colours, so one design suits every venue and no pictures are downloaded for them.
- The owner approved two more photos for each venue: ceremony and reception. Like the cover photo, they are optional and show as soon as they are saved.
- A photo shows only to guests of that part, and only when that part is at the venue. Without a cover photo, guests see a drawn garden.
- The doors are skipped for guests who already replied and for people who ask for less movement. If the page's script doesn't load, "Open invitation" still works as a plain link.
- Nothing about the doors is stored on the guest's device, so they close again when the page is loaded again before a reply.
- The admin's example is the real invitation page in a frame, so it can't differ from what guests get.
- Reading a venue's website for photos and colours, and AI pictures, were left out.
