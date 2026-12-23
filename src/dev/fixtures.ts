/**
 * Dev-only fixtures for /dev. Shaped exactly like the Discord-derived props the real
 * pages pass in, at the limits Discord enforces (guild names 2–100, emote names 2–32,
 * up to 250 static + 250 animated at boost tier 3). Never imported by production routes.
 */
import { sanitizeName } from "@/lib/names";
import { PACKS } from "@/lib/packs";
import type { SessionUser } from "@/lib/session";
import type { CatalogItem, Emote, GuildDetail, GuildSummary } from "@/lib/types";

export type DevItem = Emote & { preview: string; description?: string; tags?: string; format?: 1 | 2 | 3 | 4 };
export type DataSet = "demo" | "worst" | "empty" | "one" | "huge";

const svg = (w: number, h: number, body: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`)}`;

const wide = svg(
  256,
  64,
  `<rect width="256" height="64" rx="14" fill="#5865F2"/><text x="128" y="45" font-size="38" text-anchor="middle" font-family="system-ui" font-weight="900" fill="#fff">GG WP</text>`,
);
const tall = svg(32, 128, `<rect width="32" height="128" rx="10" fill="#22c55e"/><circle cx="16" cy="22" r="9" fill="#fff"/>`);
const tiny = svg(16, 16, `<rect width="16" height="16" rx="3" fill="#f97316"/>`);

let seq = 1_100_000_000_000_000_000n;
const id = () => String(seq++);

const emote = (name: string, preview: string, extra: Partial<Emote> = {}): DevItem => ({
  id: id(),
  name,
  animated: false,
  available: true,
  managed: false,
  addedBy: { id: "1", name: "Sam" },
  preview,
  ...extra,
});

/** Images from the packs Browse already offers. */
const fromPacks = (...ids: string[]): CatalogItem[] => PACKS.filter((p) => ids.includes(p.id)).flatMap((p) => p.items);

const stickerShots = fromPacks("noto-feelings", "fluent-reactions", "fluent-celebrate");
// In turns, so neighbours differ.
const shots = fromPacks("blobs").flatMap((blob, i) => [blob, stickerShots[i] ?? []].flat()).map((s) => ({ ...s, name: sanitizeName(s.name) }));

function series(count: number, animated: boolean, offset = 0): DevItem[] {
  return Array.from({ length: count }, (_, i) => {
    const n = i + offset;
    const shot = shots[n % shots.length]!;
    return emote(n < shots.length ? shot.name : `${shot.name.slice(0, 27)}_${n}`, shot.preview, { animated });
  });
}

/** Each with the kind it really is, unlike `series`, which needs exact numbers of both. */
const demo = (count: number) => shots.slice(0, count).map((shot) => emote(shot.name, shot.preview, { animated: shot.animated }));

const worstHead: DevItem[] = [
  emote("pepeLaughingSoHardHeCantBreathe1", shots[0]!.preview, {
    addedBy: { id: "2", name: "Aleksandra Wiśniewska-Kowalczyk" },
  }),
  emote("ok", shots[1]!.preview, { addedBy: null }),
  emote("gg_wp", wide, { addedBy: { id: "3", name: "👩🏽‍💻 Priya" } }),
  emote("tall_boi", tall),
  emote("x_", tiny),
  emote("twitch_sub_hype_emote_tier_three", shots[2]!.preview, { managed: true, addedBy: null }),
  emote("lost_boost_slot", shots[3]!.preview, { available: false }),
  emote("ok", shots[4]!.preview, { animated: true, addedBy: { id: "4", name: "Đặng Thị Ngọc Hân" } }),
];

export const devUser = (set: DataSet): SessionUser =>
  set === "worst"
    ? { id: "80351110224678912", username: "thisisaverylongusernameallowed_", globalName: "Christopher Montgomery III 🦊✨", avatar: null }
    : { id: "80351110224678912", username: "sam", globalName: "Sam", avatar: null };

export function devGuild(set: DataSet): GuildDetail {
  if (set === "worst")
    return {
      id: "900000000000000001",
      name: "Northwind Makers Guild — Developers, Designers & Friends of the Open Source Community Network",
      icon: "deadbeefdeadbeefdeadbeefdeadbeef",
      limit: 50,
      stickerLimit: 5,
    };
  return {
    id: "900000000000000001",
    name: "Pixel Garden",
    icon: null,
    limit: set === "huge" ? 250 : 50,
    stickerLimit: set === "huge" ? 60 : 15,
  };
}

export function devEmotes(set: DataSet): DevItem[] {
  switch (set) {
    case "empty":
      return [];
    case "one":
      return [emote("blobwave", shots[5]!.preview)];
    case "huge":
      return [...series(250, false), ...series(250, true, 250)];
    case "worst":
      return [...worstHead, ...series(41, false, 3), ...series(49, true, 60)];
    default:
      return demo(24);
  }
}

export function devGuilds(set: DataSet): GuildSummary[] {
  const base: GuildSummary[] = [
    { id: "900000000000000001", name: devGuild(set).name, icon: set === "worst" ? "deadbeefdeadbeefdeadbeefdeadbeef" : null, botInstalled: true },
  ];
  if (set === "empty") return [];
  if (set === "one") return base;
  const extra: GuildSummary[] =
    set === "worst"
      ? [
          { id: "900000000000000002", name: "王秀英的设计与开发服务器", icon: null, botInstalled: true },
          { id: "900000000000000003", name: "🦊 Fox Den", icon: null, botInstalled: true },
          { id: "900000000000000004", name: "نادي المبرمجين العرب للتصميم", icon: null, botInstalled: false },
          { id: "900000000000000005", name: "ab", icon: null, botInstalled: false },
          { id: "900000000000000006", name: "SafeNet | Buy and sell safely — verified middleman service, escrow & trading community", icon: "deadbeef", botInstalled: false },
          { id: "900000000000000007", name: "Benachrichtigungseinstellungenserver", icon: null, botInstalled: true },
        ]
      : [
          { id: "900000000000000002", name: "Design Lab", icon: null, botInstalled: true },
          { id: "900000000000000003", name: "SafeNet", icon: null, botInstalled: false },
        ];
  const many =
    set === "huge"
      ? Array.from({ length: 60 }, (_, i) => ({
          id: (900000000000001000n + BigInt(i)).toString(),
          name: `Community ${i + 1}`,
          icon: null,
          botInstalled: i % 3 !== 0,
        }))
      : [];
  return [...base, ...extra, ...many];
}

const sticker = (name: string, preview: string, extra: Partial<DevItem> = {}): DevItem => ({
  id: id(),
  name,
  animated: false,
  available: true,
  managed: false,
  addedBy: { id: "1", name: "Sam" },
  description: "",
  tags: "🙂",
  format: 1,
  preview,
  ...extra,
});

export function devStickers(set: DataSet): DevItem[] {
  const series = (n: number) =>
    Array.from({ length: n }, (_, i) => {
      const shot = stickerShots[i % stickerShots.length]!;
      return sticker(i < stickerShots.length ? shot.name : `${shot.name} ${i + 1}`, shot.preview, { animated: shot.animated, format: shot.animated ? 2 : 1 });
    });
  switch (set) {
    case "empty":
      return [];
    case "one":
      return [sticker("Good morning", stickerShots[0]!.preview)];
    case "huge":
      return series(60);
    case "worst":
      return [
        sticker("Absolutely not, under any circ", stickerShots[1]!.preview, {
          description: "For when someone suggests deploying on a Friday afternoon right before a long weekend",
          tags: "🙅‍♀️",
          addedBy: { id: "2", name: "Aleksandra Wiśniewska-Kowalczyk" },
        }),
        sticker("ok", stickerShots[2]!.preview, { addedBy: null, tags: "👍" }),
        sticker("Lottie wave", "", { format: 3, animated: true }),
        sticker("Party", stickerShots[3]!.preview, { format: 4, animated: true, available: false }),
        sticker("Wide banner", svg(320, 120, `<rect width="320" height="120" rx="24" fill="#5865F2"/><text x="160" y="80" font-size="56" text-anchor="middle" font-family="system-ui" font-weight="900" fill="#fff">GG WP</text>`)),
      ];
    default:
      return series(9);
  }
}
