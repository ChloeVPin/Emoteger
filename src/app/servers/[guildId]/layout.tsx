import type { Metadata } from "next";
import { Suspense } from "react";
import { ServerShell } from "@/components/shell";
import { ServersLoading } from "@/components/skeletons";
import { requireSession } from "@/lib/auth";
import { loadShell } from "@/lib/library";
import type { Session } from "@/lib/session";

/*
  The sidebar and panel frame render here, once per server. Switching between Emotes,
  Stickers and Browse swaps only what's inside the panel, so nothing around it redraws.
*/
export async function generateMetadata({ params }: LayoutProps<"/servers/[guildId]">): Promise<Metadata> {
  const session = await requireSession();
  const { guildId } = await params;
  const { guild } = await loadShell(session, guildId);
  return { title: { default: guild.name, template: `%s · ${guild.name} · Emoteger` } };
}

export default async function ServerLayout({ children, params }: LayoutProps<"/servers/[guildId]">) {
  const session = await requireSession();
  const { guildId } = await params;

  /*
    The shell waits on Discord, so stream its skeleton immediately instead of leaving
    the first paint blank until the guild list arrives.
  */
  return (
    <Suspense fallback={<ServersLoading />}>
      <Shell session={session} guildId={guildId}>
        {children}
      </Shell>
    </Suspense>
  );
}

async function Shell({ session, guildId, children }: { session: Session; guildId: string; children: React.ReactNode }) {
  const { guild, guilds } = await loadShell(session, guildId);
  return (
    <ServerShell user={session.user} guild={guild} guilds={guilds}>
      {children}
    </ServerShell>
  );
}
