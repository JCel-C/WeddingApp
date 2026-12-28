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
