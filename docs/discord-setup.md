# Discord setup and deployment

Emoteger needs your own Discord application and bot. It is self-hosted, so there is no shared server or key.

## Requirements

- [Bun](https://bun.sh) 1.4 or newer
- A Discord account that owns or administers the servers you want to manage, or has **Manage Expressions** in them

`bun run` starts Next's CLI with Node if Node is on your `PATH` (and with Bun if it isn't), so an installed Node must be 20.9 or newer.

## Discord application

1. Open the [Discord Developer Portal](https://discord.com/developers/applications) and click **New Application**.
2. On the **OAuth2** page:
   - Copy the **Client ID** and **Client Secret** (reset it if it is hidden). These are `CLIENT_ID` and `CLIENT_SECRET`.
   - Under **Redirects**, add `http://localhost:3000/api/auth/callback`. Add your production URL too when you deploy, for example `https://emotes.example.com/api/auth/callback`. It has to match exactly.
3. On the **Bot** page:
   - Click **Reset Token** and copy it. This is `BOT_TOKEN`.
   - Leave **Requires OAuth2 Code Grant** off.
   - Leave **Public Bot** on if other people should be able to add your bot to their servers. If it is off, only you (the application owner) can add it.
   - No privileged gateway intents are needed. Emoteger only uses the REST API.

Sign-in asks for the `identify` and `guilds` scopes: your profile, and the list of servers you are in, so Emoteger can show the ones you can manage.

The bot does the actual work, so it has to be in each server you manage. After signing in, servers without the bot appear under "Not added yet" with an **Add** button that opens Discord's invite page. To invite it by hand:

```
https://discord.com/oauth2/authorize?client_id=YOUR_CLIENT_ID&scope=bot&permissions=8797166764032
```

That permission value is **Manage Expressions** plus **Create Expressions**, nothing else.

## Deploy

```sh
bun install --frozen-lockfile
bun run build
bun start              # listens on port 3000, set PORT to change it
```

- Set the same variables as in `.env.example`, in a `.env` file next to the app or in your host's environment.
- Serve it over HTTPS. In production the session cookie is marked `Secure`, so sign-in will not stick over plain HTTP outside localhost.
- Behind a reverse proxy, set `APP_URL` to the public URL (for example `https://emotes.example.com`, no trailing slash). It builds the OAuth redirect, so it has to match what you added in the Developer Portal.
- Changing `SESSION_SECRET` signs everyone out.
- The app writes a catalog cache to `.cache/` in the working directory. It is safe to delete, but keep it on a persistent disk if you can: when a source is down, the last good copy is served instead of an error.

## If something is wrong

- **"Setup isn't finished"** lists the values missing from `.env`. Restart Emoteger after changing it.
- **"Discord doesn't recognize this app"**: `CLIENT_ID` and `CLIENT_SECRET` have to come from the same application. Resetting the secret in the Developer Portal makes the old one stop working.
- **"Discord doesn't know this address"**: add the exact callback URL under **OAuth2 → Redirects**, and check `APP_URL`.
- **"Discord rejected the bot token"**: copy `BOT_TOKEN` again from the **Bot** page.
