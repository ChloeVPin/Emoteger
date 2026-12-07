import type { Metadata } from "next";
import { Browse } from "@/components/browse/browse";
import { PACKS } from "@/lib/packs";
import { requireSession } from "@/lib/auth";
import { loadLibrary } from "@/lib/library";

type Props = PageProps<"/servers/[guildId]/browse">;

export const metadata: Metadata = { title: "Browse" };

export default async function BrowsePage({ params }: Props) {
  const session = await requireSession();
  const { guildId } = await params;
  // Existing emotes and stickers give us free slots and names to avoid clashing with.
  const [{ guild, items }, stickers] = await Promise.all([
    loadLibrary(session, guildId, "emote"),
    loadLibrary(session, guildId, "sticker"),
  ]);
  return <Browse key={guild.id} guild={guild} existing={items} existingStickers={stickers.items} packs={PACKS} />;
}
