import type { AssetKind, GuildDetail } from "@/lib/types";
import { GuildIcon } from "../avatar";
import { Slots } from "../slots";

/** The side panel while nothing is selected: which server this is, and how full. */
export function Overview({ kind, guild, used }: { kind: AssetKind; guild: GuildDetail; used: { static: number; animated: number } }) {
  return (
    <div className="flex flex-col gap-5 p-4">
      <div className="flex min-w-0 items-center gap-3">
        <GuildIcon guild={guild} size={32} />
        <h2 dir="auto" title={guild.name} className="display line-clamp-2 min-w-0 flex-1 text-md font-semibold [overflow-wrap:anywhere]">
          {guild.name}
        </h2>
      </div>
      <Slots kind={kind} guild={guild} used={used} />
    </div>
  );
}
