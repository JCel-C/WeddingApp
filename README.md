# WeddingApp

A wedding app for venues, couples and guests. The brief is in [ALPHA_BUILD.md](ALPHA_BUILD.md), and progress is in [docs/PROGRESS.md](docs/PROGRESS.md).

## Set up on Windows

1. Install [Node.js LTS](https://nodejs.org), [Git](https://git-scm.com) and [Docker Desktop](https://www.docker.com/products/docker-desktop/).
2. Start Docker Desktop and wait until it says it is running.
3. Install pnpm:

   ```powershell
   npm install -g pnpm@12.31.0
   ```

4. In the project folder, install the packages and the test browser:

   ```powershell
   pnpm install
   pnpm --filter @repo/web exec playwright install chromium
   ```

5. Start everything:

   ```powershell
   pnpm dev
   ```

The first start downloads the local database, which can take several minutes. No `.env` file is needed.

## See it working

- **Web:** open <http://localhost:3100>.
- **Phone:** install Expo Go, join the same Wi-Fi as the computer, and scan the QR code in the terminal. Use the Expo Go app on Android, or the Camera app on iPhone.
- **Database:** open <http://localhost:54323> to browse the tables.

- **Test inbox:** open <http://localhost:54324> to read the emails the app sends locally. Nothing leaves your computer.

Sign in with one of the invented accounts listed at the top of [supabase/seed.sql](supabase/seed.sql), which also gives their password. Venue accounts use the web, and couple accounts use the phone.

As `admin@rosewood.example` you can set up rooms, tables, menus, the brand and the team, and invite couples.

On the phone, a couple picks the dishes to offer and manages their guests. To accept an invitation there, tap **I have an invitation** and paste the link from the email.

To reply as a guest, open a household in the app, tap **Share invitation**, and open the link on any device on the same Wi-Fi.

To see an invitation from start to finish, create a venue, open the test inbox and follow the link:

```powershell
pnpm venue:create "My Test Venue" my-test-venue owner@example.com
```

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Starts the database, web app and mobile app |
| `pnpm lint` | Checks code style |
| `pnpm typecheck` | Checks types |
| `pnpm test` | Runs unit and database access tests |
| `pnpm test:e2e` | Builds the web app and tests it in a browser |
| `pnpm db:reset` | Rebuilds the local database from migrations and seed data. **Erases local data** |
| `pnpm db:types` | Updates `supabase/types.ts` after a migration |
| `pnpm venue:create "Name" slug email` | Creates a venue and emails its first admin an invitation |
| `pnpm test:backup` | Proves that a backup can be restored, using a second, temporary database |
| `pnpm backup local` | Saves the data, sign-ins and pictures in `backups/` |
| `pnpm restore local <folder>` | Puts a backup into an **empty** environment and checks it |
| `pnpm check:secrets` | Looks for secrets in the project and in built apps. Add `--history` to search all of Git |
| `pnpm check:release alpha` | Checks the settings of `staging` or `alpha` |
| `pnpm db:start`, `pnpm db:stop` | Starts or stops only the database |

Press Ctrl+C to stop `pnpm dev`. The database keeps running until `pnpm db:stop`.

To put it online, see [docs/RELEASE.md](docs/RELEASE.md). For the people testing it, see [docs/ALPHA_GUIDE.md](docs/ALPHA_GUIDE.md).

## If something goes wrong

- **The phone can't load the app or the database:** check that both are on the same Wi-Fi. If Windows Firewall asks, allow Node.js and Docker on private networks. Guest and office Wi-Fi often stops devices from reaching each other.
- **Expo Go says the project is incompatible:** update Expo Go. This project uses Expo SDK 58.
- **A port is already in use:** the project uses 3100, 3101, 8081 and 54320 to 54325.
- **PowerShell says running scripts is disabled:** use `pnpm.cmd` and `npm.cmd` in place of `pnpm` and `npm`.

The local database can be reached by other devices on your network and uses well-known development keys. Keep only invented data in it.
