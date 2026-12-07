import type { Metadata } from "next";
import { Library } from "@/components/manager/library";
import { requireSession } from "@/lib/auth";
import { loadLibrary } from "@/lib/library";

type Props = PageProps<"/servers/[guildId]/stickers">;

export const metadata: Metadata = { title: "Stickers" };

export default async function StickersPage({ params }: Props) {
  const session = await requireSession();
  const { guildId } = await params;
  const { guild, items } = await loadLibrary(session, guildId, "sticker");
  return <Library key={`${guild.id}-sticker`} kind="sticker" user={session.user} guild={guild} initial={items} />;
}
