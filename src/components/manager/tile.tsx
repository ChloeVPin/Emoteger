"use client";

import { memo, useState } from "react";
import { CheckIcon } from "../icons";
import { TileGridItem } from "../tile-grid-parts";
import type { KindConfig } from "./kinds";
import type { Item } from "./types";

/** Shared with Browse, so both grids look and measure the same. */
export const tileClass =
  "tile group relative flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-lg px-1 pt-2 pb-1.5 outline-offset-0";
export const tileImage = (large: boolean) =>
  large ? "h-20 w-auto max-w-full object-contain" : "h-11 w-auto max-w-[min(100%,96px)] object-contain";

/** A name that gives way in the middle, since names in a series tend to differ at the end. */
export function TileName({ children }: { children: string }) {
  const tail = children.length > 8 ? 4 : 0;
  return (
    <span className="flex w-full justify-center text-xs whitespace-pre text-fg-3 group-aria-pressed:text-fg">
      <span className="overflow-hidden text-ellipsis">{children.slice(0, children.length - tail)}</span>
      {tail ? <span>{children.slice(-tail)}</span> : null}
    </span>
  );
}

export function CheckMark({ on }: { on: boolean }) {
  return (
    <span
      className={`grid size-4 place-items-center rounded-full ${on ? "bg-fg text-bg" : "bg-bg shadow-[inset_0_0_0_1.5px_var(--color-fg-3)]"}`}
    >
      {on ? <CheckIcon size={10} strokeWidth={2.25} /> : null}
    </span>
  );
}

export const Tile = memo(function Tile({
  item,
  selected,
  selecting,
  index,
  fresh,
  cfg,
}: {
  item: Item;
  selected: boolean;
  /** Building a selection: every tile shows its check mark. */
  selecting: boolean;
  index: number;
  fresh: boolean;
  cfg: KindConfig;
}) {
  const [hover, setHover] = useState(false);
  // The animated frame loads on hover; keep the still visible until it's ready so it never flashes empty.
  const [animatedReady, setAnimatedReady] = useState(false);
  const sticker = cfg.kind === "sticker";
  const uploading = item.status === "uploading";
  const src = item.preview ?? cfg.imageUrl(item, sticker ? 160 : 96);
  // Emotes show a still frame until hovered; sticker files animate on their own.
  const play = !sticker && item.animated && !item.preview && (hover || (selected && !selecting));
  const img = tileImage(sticker);
  const quoted = cfg.quote(item.name);

  return (
    <li className="min-w-0">
      <TileGridItem
        value={item.key}
        label={quoted}
        index={index}
        disabled={uploading}
        data-key={item.key}
        data-status={item.status}
        title={quoted}
        aria-label={quoted}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        className={`${tileClass} ${fresh ? "pop-in" : ""}`}
      >
        <span className={`relative grid w-full place-items-center ${sticker ? "h-20" : "h-11"}`}>
          {!src ? (
            <span className="grid size-16 place-items-center rounded-lg bg-raised text-xs font-medium text-fg-2">Lottie</span>
          ) : (
            <img
              src={src}
              alt=""
              loading={index < 64 ? "eager" : "lazy"}
              decoding="async"
              draggable={false}
              className={`${img} transition-opacity duration-200 ${uploading ? "opacity-40" : ""} ${
                item.available ? "" : "opacity-40 grayscale"
              } ${play && animatedReady ? "invisible" : ""}`}
            />
          )}
          {play ? (
            <img
              src={cfg.imageUrl(item, 96, true) ?? ""}
              alt=""
              draggable={false}
              onLoad={() => setAnimatedReady(true)}
              className={`absolute ${img} transition-opacity duration-150 ${animatedReady ? "opacity-100" : "opacity-0"}`}
            />
          ) : null}
          {uploading ? <span aria-hidden className="spinner absolute" /> : null}
        </span>
        <TileName>{item.name}</TileName>
        {uploading ? null : (
          // A pointer shortcut into selecting; the keyboard has Space. Presses on it read as "add this one".
          <span
            data-check
            aria-hidden
            className={`absolute top-0 right-0 p-1.5 ${
              selecting ? "" : "opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:none)]:hidden"
            }`}
          >
            <CheckMark on={selecting && selected} />
          </span>
        )}
      </TileGridItem>
    </li>
  );
});
