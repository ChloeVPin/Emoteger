"use client";

import { toast } from "@ui-sdk/react/toast";
import { Button } from "../button";
import { DownloadIcon, TrashIcon } from "../icons";
import { type PickAction, PickedList } from "../picked";
import { type KindConfig, downloadMany } from "./kinds";
import type { Item } from "./types";

export async function downloadSelection(cfg: KindConfig, items: Item[], name: string) {
  const missed = await downloadMany(cfg, items, name);
  if (missed.length === items.length) toast.error("Couldn't download", { description: "Discord's image server didn't answer." });
  else if (missed.length) toast.error(`${missed.length} couldn't be downloaded`, { description: missed.join(", ") });
}

/** The side panel while several items are being picked. */
export function Selection({
  cfg,
  items,
  zipName,
  action,
  onRemove,
  onDelete,
}: {
  cfg: KindConfig;
  items: Item[];
  zipName: string;
  action: PickAction;
  onRemove: (key: string) => void;
  onDelete: () => void;
}) {
  const deletable = items.filter((i) => !i.managed).length;
  const noun = (n: number) => (n === 1 ? cfg.noun : cfg.plural);
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto p-4 [scrollbar-width:thin]">
        <PickedList
          items={items.map((i) => ({ key: i.key, name: i.name, src: i.preview ?? cfg.imageUrl(i, 64) }))}
          onRemove={onRemove}
          action={action}
        />
      </div>
      <div className="flex flex-col gap-2 border-t border-line p-4">
        <Button variant="quiet" disabled={!items.length} pendingAnnouncement="Downloading" onClick={() => downloadSelection(cfg, items, zipName)}>
          <DownloadIcon size={15} className="text-fg-3" />
          Download
        </Button>
        <Button variant="danger" disabled={!deletable} onClick={onDelete}>
          <TrashIcon />
          {deletable ? `Delete ${deletable} ${noun(deletable)}…` : "Delete"}
        </Button>
      </div>
    </>
  );
}
