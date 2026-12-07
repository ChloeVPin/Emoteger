import { AppHeader } from "@/components/app-header";
import { Browse } from "@/components/browse/browse";
import { Library } from "@/components/manager/library";
import { ServerList } from "@/components/server-list";
import { ServerShell } from "@/components/shell";
import { LibrarySkeleton, ServersSkeleton } from "@/components/skeletons";
import { PACKS } from "@/lib/packs";
import { type DataSet, devEmotes, devGuild, devGuilds, devStickers, devUser } from "./fixtures";

const SETS: DataSet[] = ["demo", "worst", "empty", "one", "huge"];
const SCREENS = ["servers", "emotes", "stickers", "browse"] as const;

/** Dev-only stress harness: real components, worst-case Discord-shaped data. */
export function DevHarness({ searchParams: sp }: { searchParams: Record<string, string | string[] | undefined> }) {
  const set = (SETS.includes(sp.data as DataSet) ? sp.data : "worst") as DataSet;
  const screen = SCREENS.find((s) => s === sp.screen) ?? "emotes";
  const user = devUser(set);

  // ?loading=1 shows the loading frame for the chosen screen, to compare against the real one.
  const loading = sp.loading === "1";
  const section = screen === "stickers" ? "sticker" : screen === "browse" ? "browse" : "emote";
  // ?theme=dark previews the alternate theme; anything else keeps the app's own.
  const theme = sp.theme === "dark" ? "dark" : undefined;
  const href = (over: { screen?: string; data?: string; theme?: string }) => {
    const params = new URLSearchParams({ screen, data: set });
    if (sp.theme) params.set("theme", String(sp.theme));
    for (const [k, v] of Object.entries(over)) {
      if (v === undefined) params.delete(k);
      else params.set(k, v);
    }
    return `/dev?${params}`;
  };
  const pill = (active: boolean) =>
    `rounded-full px-2.5 py-1 transition-colors ${active ? "bg-fg text-bg" : "[@media(hover:hover)]:hover:bg-hover"}`;

  return (
    <div data-theme={theme} className="min-h-dvh bg-bg text-fg">
      {screen === "servers" ? (
        loading ? (
          <ServersSkeleton />
        ) : (
          <>
            <AppHeader user={user} />
            <main className="enter mx-auto max-w-[600px] px-4 pt-10 pb-24 sm:pt-16">
              <h1 className="display px-3 text-[20px] font-semibold">Servers</h1>
              <ServerList guilds={devGuilds(set)} inviteUrl={() => "#"} />
            </main>
          </>
        )
      ) : (
        // Same structure as app/servers/[guildId]/layout.tsx.
        <ServerShell user={user} guild={devGuild(set)} guilds={devGuilds(set).filter((g) => g.botInstalled)}>
          {loading ? (
            <LibrarySkeleton section={section} />
          ) : screen === "browse" ? (
            <Browse key={set} guild={devGuild(set)} existing={devEmotes(set)} existingStickers={devStickers(set)} packs={PACKS} />
          ) : (
            <Library
              key={`${screen}-${set}`}
              kind={screen === "stickers" ? "sticker" : "emote"}
              user={user}
              guild={devGuild(set)}
              initial={screen === "stickers" ? devStickers(set) : devEmotes(set)}
            />
          )}
        </ServerShell>
      )}

      <nav
        aria-label="Dev data"
        data-agent-hidden
        style={{ font: "12px system-ui", position: "fixed", left: "50%", bottom: 12, transform: "translateX(-50%)", zIndex: 100 }}
        className="flex max-w-[calc(100vw-1.5rem)] gap-1 overflow-x-auto rounded-full bg-overlay p-1 whitespace-nowrap text-fg-2 shadow-(--shadow-float) [scrollbar-width:none]"
      >
        {SCREENS.map((s) => (
          <a key={s} href={href({ screen: s })} className={pill(s === screen)}>
            {s}
          </a>
        ))}
        <span className="mx-1 w-px bg-line-strong" />
        {SETS.map((d) => (
          <a key={d} href={href({ data: d })} className={pill(d === set)}>
            {d}
          </a>
        ))}
        <span className="mx-1 w-px bg-line-strong" />
        <a href={href({ theme: theme ? undefined : "dark" })} className={pill(Boolean(theme))}>
          theme: {theme ?? "light"}
        </a>
      </nav>
    </div>
  );
}
