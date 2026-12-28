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

Each app should show "Hello from the local database".

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Starts the database, web app and mobile app |
| `pnpm lint` | Checks code style |
| `pnpm typecheck` | Checks types |
| `pnpm test` | Runs unit and database access tests |
| `pnpm test:e2e` | Builds the web app and tests it in a browser |
| `pnpm db:reset` | Rebuilds the local database from migrations and seed data. **Erases local data** |
| `pnpm db:start`, `pnpm db:stop` | Starts or stops only the database |

Press Ctrl+C to stop `pnpm dev`. The database keeps running until `pnpm db:stop`.

## If something goes wrong

- **The phone can't load the app or the database:** check that both are on the same Wi-Fi. If Windows Firewall asks, allow Node.js and Docker on private networks. Guest and office Wi-Fi often stops devices from reaching each other.
- **Expo Go says the project is incompatible:** update Expo Go. This project uses Expo SDK 58.
- **A port is already in use:** the project uses 3100, 3101, 8081 and 54320 to 54324.
- **PowerShell says running scripts is disabled:** use `pnpm.cmd` and `npm.cmd` in place of `pnpm` and `npm`.

The local database can be reached by other devices on your network and uses well-known development keys. Keep only invented data in it.
