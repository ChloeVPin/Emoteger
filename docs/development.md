# Working on Emoteger

```sh
bun dev             # development server
bun run test        # tests
bun run typecheck   # generate route types, then type check
bun run build       # production build
bun run packs       # rebuild src/data/packs.json from scripts/packs/spec.ts
```

`/dev` shows the real screens with made-up servers and needs no Discord account. It only exists in development. Pick what to look at in the bar at the bottom, or in the address:

- `screen`: `servers`, `emotes`, `stickers` or `browse`
- `data`: `demo`, `worst` (long names, missing images), `empty`, `one` or `huge` (500 emotes)
- `loading=1`: the loading frame

Browsing works there. Uploading, renaming, deleting and adding need a signed-in server.
