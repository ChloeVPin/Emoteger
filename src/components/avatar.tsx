"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@ui-sdk/react/avatar";
import { useMemo } from "react";
import { avatarUrl, guildIconUrl } from "@/lib/cdn";
import { ditherPath } from "@/lib/dither";
import type { SessionUser } from "@/lib/session";

function Icon({ id, src, size, className }: { id: string; src: string | null; size: number; className: string }) {
  const dots = useMemo(() => ditherPath(id), [id]);
  return (
    <Avatar
      aria-hidden="true"
      className={`relative inline-grid shrink-0 overflow-hidden bg-raised ${className}`}
      style={{ width: size, height: size }}
    >
      {src ? <AvatarImage src={src} alt="" width={size} height={size} className="size-full object-cover" draggable={false} /> : null}
      <AvatarFallback className="size-full">
        <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className="size-full fill-fg-2">
          <path d={dots} />
        </svg>
      </AvatarFallback>
    </Avatar>
  );
}

export function GuildIcon({
  guild,
  size = 32,
  className = "",
}: {
  guild: { id: string; icon: string | null };
  size?: number;
  className?: string;
}) {
  return (
    <Icon id={guild.id} src={guildIconUrl(guild.id, guild.icon, size * 2)} size={size} className={`${size < 28 ? "rounded-sm" : "rounded-md"} ${className}`} />
  );
}

export function UserAvatar({ user, size = 24 }: { user: SessionUser; size?: number }) {
  return <Icon id={user.id} src={avatarUrl(user, size * 2)} size={size} className="rounded-full" />;
}
