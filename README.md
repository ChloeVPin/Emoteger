<img src="public/logo.png" alt="Emoteger" width="64">

# Emoteger

Manage your Discord server's emotes and stickers from the web.

![The emote library, with the inspector open on one emote](docs/screenshot.jpg)

Self-hosted: you run it with your own Discord application and bot.

## Run

```sh
git clone https://github.com/ChloeVPin/Emoteger.git
cd Emoteger
cp .env.example .env   # fill in the Discord values
bun install
bun dev
```

Open [localhost:3000](http://localhost:3000). Bun 1.4 or newer is required. If you also have Node installed, it must be 20.9 or newer.

Discord setup, bot permissions, and deployment are in [docs/discord-setup.md](docs/discord-setup.md).

## Scripts

```sh
bun dev             # development server
bun run build       # production build
bun start           # production server
bun run typecheck   # generate route types, then type check
bun run packs       # rebuild src/data/packs.json from scripts/packs/spec.ts
```

## Credits

Emotes from [emoji.gg](https://emoji.gg) and [7TV](https://7tv.app) belong to their creators. [Noto Animated Emoji](https://googlefonts.github.io/noto-emoji-animation/) by Google (CC BY 4.0). [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) by Microsoft (MIT). Icons by [IconMCP](https://iconmcp.com) (MIT). Not affiliated with Discord.

## License

[MIT](LICENSE)
