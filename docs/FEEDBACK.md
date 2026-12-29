# Letting someone elsewhere try the app

This opens a separate copy of the app to people you name, from this computer. It needs no domain, no accounts and no app store. The copy has its own database, invented weddings, keys and password, so testers never reach your own data.

## Once

1. Get Cloudflare's free tunnel program from its [official releases](https://github.com/cloudflare/cloudflared/releases). On Windows, that is `cloudflared-windows-amd64.exe`. Save it as `.feedback/bin/cloudflared.exe`.
2. Make the copy. Do this again after changing the app, or to start afresh. **It erases what testers entered.**

   ```powershell
   pnpm feedback:build
   ```

3. Try it on this computer:

   ```powershell
   pnpm feedback:start --local
   ```

## Each time

1. Start it with the email address of every person who may get in. Add your own to look at it yourself.

   ```powershell
   pnpm feedback:start tester@mail.com you@mail.com
   ```

2. Send them the message it prints. Cloudflare emails each person a code to get in.
3. Keep the window open and the computer awake. **Ctrl+C** closes it for everyone. The addresses are new each time.
4. To stop its database too:

   ```powershell
   pnpm feedback:stop
   ```

## Tell your testers

- Use invented names only, because this is not ready for real people's details.
- The couple's part is really a phone app. In a browser, scrolling and dragging feel different.
- Venue and couple can't be reached by email from here. Invitation emails arrive only at <http://localhost:54524>, on this computer.

## Good questions to ask

1. As the couple: add a family, seat them, and find out what you still owe. Where did you stop to think?
2. As a guest: reply on your phone. Was anything unclear?
3. As the venue: which wedding needs attention first, and how did you find out?
4. What did you expect to find, and didn't?

## How it is closed off

- Only the addresses you give can get in. Before it opens, the copy checks from outside that a stranger is stopped, and closes itself if not.
- One gateway passes on the website, the couple's app, and only that app's own database requests.
- The sample password in this public repository doesn't work in the copy.
- Cloudflare carries the traffic, sees the testers' email addresses, and gives no guarantee that a free tunnel stays up. It is meant for testing only.
