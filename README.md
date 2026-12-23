<img src="public/logo.png" alt="" width="64">

# Emoteger

Manage your Discord server's emotes and stickers from the web.

![Emoteger showing a server's emotes, with three selected to download or delete](docs/library.webp)

Upload, rename, download and delete, one at a time or many at once. Add more from emoji.gg, 7TV, Noto and Fluent Emoji.

## Try it

You need [Bun](https://bun.sh) 1.4 or newer.

```sh
git clone https://github.com/ChloeVPin/Emoteger.git
cd Emoteger
bun install
bun dev
```

Open [localhost:3000/dev](http://localhost:3000/dev) to look around with a made-up server. No Discord account needed.

## Use it with your server

You run Emoteger yourself, with your own Discord application and bot. [Set those up first](docs/discord-setup.md), then:

```sh
cp .env.example .env   # fill in the values from Discord
bun dev
```

Open [localhost:3000](http://localhost:3000) and sign in.

emoji.gg's 18+ category is hidden unless you set `ADULT_EMOTES=1` in `.env`.

## More

- [Discord setup and deployment](docs/discord-setup.md)
- [Working on Emoteger](docs/development.md)

## Credits

Emotes from [emoji.gg](https://emoji.gg) and [7TV](https://7tv.app) belong to their creators. [Noto Animated Emoji](https://googlefonts.github.io/noto-emoji-animation/) by Google (CC BY 4.0). [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) by Microsoft (MIT). Icons by [IconMCP](https://iconmcp.com) (MIT). Not affiliated with Discord.

## License

[MIT](LICENSE)
