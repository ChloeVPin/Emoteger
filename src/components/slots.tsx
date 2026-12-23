"use client";

import { Meter, MeterIndicator, MeterLabel, MeterTrack, MeterValue } from "@ui-sdk/react/meter";
import type { AssetKind, GuildDetail } from "@/lib/types";

type Count = { static: number; animated: number };

const none: Count = { static: 0, animated: 0 };

export const countOf = (items: Iterable<{ animated: boolean }>): Count => {
  const count = { ...none };
  for (const item of items) count[item.animated ? "animated" : "static"]++;
  return count;
};

function Slot({ label, used, adding, limit }: { label: string; used: number; adding: number; limit: number }) {
  const total = used + adding;
  const over = total - limit;
  const width = (n: number) => `${Math.min(100, (n / Math.max(1, limit)) * 100)}%`;
  return (
    <Meter value={total} min={0} max={Math.max(1, limit)} getValueLabel={() => `${total} of ${limit} used`}>
      <div className="flex h-6 items-center justify-between">
        <MeterLabel className="text-fg-2">{label}</MeterLabel>
        <MeterValue className="tabular text-fg-3">
          <span className={over > 0 ? "text-danger" : "text-fg"}>{total}</span> / {limit}
        </MeterValue>
      </div>
      <MeterTrack className="relative mt-1 h-[3px] w-full overflow-hidden rounded-full bg-line">
        <MeterIndicator className="sr-only" />
        <span
          className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-300 motion-reduce:transition-none ${over > 0 ? "bg-danger" : "bg-fg-2/45"}`}
          style={{ width: width(total) }}
        />
        <span
          className="absolute inset-y-0 left-0 rounded-full bg-fg-2 transition-[width] duration-300 motion-reduce:transition-none"
          style={{ width: width(used) }}
        />
      </MeterTrack>
      {over > 0 ? <p className="mt-1.5 text-xs text-danger">{over} over the limit</p> : null}
    </Meter>
  );
}

/** How full the server is, and how full it would be with what's being added. */
export function Slots({ kind, guild, used, adding = none }: { kind: AssetKind; guild: GuildDetail; used: Count; adding?: Count }) {
  if (kind === "sticker") {
    return <Slot label="Stickers" used={used.static + used.animated} adding={adding.static + adding.animated} limit={guild.stickerLimit} />;
  }
  return (
    <div className="flex flex-col gap-4">
      <Slot label="Static" used={used.static} adding={adding.static} limit={guild.limit} />
      <Slot label="Animated" used={used.animated} adding={adding.animated} limit={guild.limit} />
    </div>
  );
}
