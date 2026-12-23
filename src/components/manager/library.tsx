"use client";

import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle, createDrawerController } from "@ui-sdk/react/drawer";
import { FileInput, createFileInputController } from "@ui-sdk/react/file-input";
import { useShortcut } from "@ui-sdk/react/shortcuts";
import { toast } from "@ui-sdk/react/toast";
import Link from "next/link";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import type { SessionUser } from "@/lib/session";
import type { AssetKind, GuildDetail } from "@/lib/types";
import { Button } from "../button";
import { PAGE_COMMAND, type PageCommand, SearchButton, commandMenu } from "../command-menu";
import { CloseIcon, DownloadIcon, PlusIcon, SmileIcon, StickerIcon, TrashIcon } from "../icons";
import { PageBody, PageHeader, headerSearch, tileColumns } from "../page";
import { SelectionBar } from "../picked";
import { countOf } from "../slots";
import { TileGrid } from "../tile-grid-parts";
import { api, patiently } from "./api";
import { type Target, bulk } from "./bulk";
import { DropOverlay } from "./drop-overlay";
import { Inspector } from "./inspector";
import { KINDS, type KindConfig } from "./kinds";
import { Overview } from "./overview";
import { Segmented } from "./segmented";
import { Selection, downloadSelection } from "./selection";
import { Tile } from "./tile";
import type { Fields, Filter, Item } from "./types";
import { useMediaQuery } from "./use-media-query";

const REMOVE_MS = 180;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "static", label: "Static" },
  { value: "animated", label: "Animated" },
];

const isEditable = (el: Element | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

export function Library({
  kind,
  user,
  guild,
  initial,
}: {
  kind: AssetKind;
  user: SessionUser;
  guild: GuildDetail;
  initial: Omit<Item, "key">[];
}) {
  const cfg = KINDS[kind];
  const limit = cfg.limit(guild);
  const [items, setItems] = useState<Item[]>(() => initial.map((e) => ({ ...e, key: e.id })));
  /** One key opens that item; while `selecting`, it's everything picked so far. */
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [selecting, setSelecting] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [fresh] = useState(() => new Set<string>());
  const [uploader] = useState(createFileInputController);
  const deferredQuery = useDeferredValue(query);
  const deferredFilter = useDeferredValue(filter);

  const itemsRef = useRef(items);
  const gridRef = useRef<HTMLUListElement>(null);
  const isDesktop = useMediaQuery("(min-width: 1024px)");

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const used = useMemo(() => countOf(items.filter((i) => i.status !== "removing")), [items]);
  const count = used.static + used.animated;

  const visible = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase().replace(/^:|:$/g, "");
    return items.filter(
      (i) =>
        (deferredFilter === "all" || (deferredFilter === "animated") === i.animated) &&
        (!q ||
          i.name.toLowerCase().includes(q) ||
          i.id === q ||
          Boolean(i.tags?.toLowerCase().includes(q)) ||
          Boolean(i.description?.toLowerCase().includes(q))),
    );
  }, [items, deferredFilter, deferredQuery]);

  const chosen = useMemo(() => new Set(selectedKeys), [selectedKeys]);
  const picked = useMemo(() => items.filter((i) => chosen.has(i.key) && i.status !== "removing"), [items, chosen]);
  const open = selecting ? null : (picked[0] ?? null);
  const selectable = visible.filter((i) => i.id && i.status !== "removing");

  const clear = useCallback(() => {
    setSelectedKeys([]);
    setSelecting(false);
  }, []);
  /** Everything in view. Picks a filter is hiding stay picked. */
  const selectAll = () => {
    const shown = selectable.map((i) => i.key);
    setSelectedKeys((keys) => (selecting ? [...new Set([...keys, ...shown])] : shown));
    setSelecting(true);
  };

  const upload = useCallback(
    async (files: File[]) => {
      const images = files.filter((f) => cfg.accept.includes(f.type));
      if (images.length === 0) {
        if (files.length) toast.error(`Use ${cfg.acceptHint}`);
        return;
      }

      const live = itemsRef.current.filter((i) => i.status !== "removing");
      const taken = new Set(live.map((i) => i.name.toLowerCase()));
      const used = countOf(live);

      const targets: Target[] = [];
      const turnedAway: string[] = [];
      const full = (animated: boolean) => (cfg.pooled ? used.static + used.animated : used[animated ? "animated" : "static"]) >= limit;
      for (const file of images) {
        let prepared: Awaited<ReturnType<typeof cfg.prepare>>;
        try {
          prepared = await cfg.prepare(file);
        } catch (error) {
          toast.error(file.name, { description: (error as Error).message });
          continue;
        }
        const pool = prepared.animated ? "animated" : "static";
        if (full(prepared.animated)) {
          turnedAway.push(file.name);
          continue;
        }
        used[pool]++;
        const name = cfg.nameFromFile(file, taken);
        taken.add(name.toLowerCase());
        const key = `upload-${crypto.randomUUID()}`;
        fresh.add(key);
        window.setTimeout(() => fresh.delete(key), 1000);
        const item: Item = {
          key,
          id: "",
          name,
          animated: prepared.animated,
          format: prepared.format,
          description: kind === "sticker" ? "" : undefined,
          tags: kind === "sticker" ? name : undefined,
          available: true,
          managed: false,
          addedBy: { id: user.id, name: user.globalName ?? user.username },
          preview: URL.createObjectURL(file),
          status: "uploading",
        };
        const fields = kind === "sticker" ? { name, description: "", tags: name } : { name };
        targets.push({ key, id: "", name, upload: { fields: { ...fields, image: prepared.image }, item } });
        setItems((prev) => [...prev, item]);
      }

      if (turnedAway.length) {
        toast.error(`No slots left for ${turnedAway.length === 1 ? turnedAway[0] : `${turnedAway.length} images`}`, {
          description: turnedAway.length === 1 ? undefined : turnedAway.join(", "),
        });
      }
      if (targets.length === 0) return;
      setFilter("all");
      setQuery("");
      requestAnimationFrame(() =>
        gridRef.current
          ?.querySelector(`[data-key="${targets[0]!.key}"]`)
          ?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }),
      );

      bulk.upload({ guildId: guild.id, guildName: guild.name, kind, targets });
    },
    [guild, limit, user, fresh, cfg, kind],
  );

  const update = useCallback(
    async (key: string, fields: Fields) => {
      const before = itemsRef.current.find((i) => i.key === key);
      if (!before) return;
      setItems((prev) => prev.map((i) => (i.key === key ? { ...i, ...fields } : i)));
      try {
        const { data: updated } = await patiently(
          () => api.update(kind, guild.id, before.id, fields),
          (seconds) => toast("Waiting on Discord", { description: `Saving ${cfg.quote(before.name)} in ${seconds}s` }),
        );
        setItems((prev) =>
          prev.map((i) =>
            i.key === key ? { ...i, name: updated.name, description: updated.description, tags: updated.tags } : i,
          ),
        );
      } catch (error) {
        setItems((prev) => prev.map((i) => (i.key === key ? before : i)));
        toast.error("Couldn't save", { description: (error as Error).message });
        throw error;
      }
    },
    [guild.id, kind, cfg],
  );

  const remove = useCallback(
    (key: string) => {
      const list = itemsRef.current;
      const index = list.findIndex((i) => i.key === key);
      const item = list[index];
      if (!item) return;

      setSelectedKeys([]);
      setItems((prev) => prev.map((i) => (i.key === key ? { ...i, status: "removing" } : i)));
      window.setTimeout(() => {
        setItems((prev) => prev.filter((i) => !(i.key === key && i.status === "removing")));
      }, REMOVE_MS);

      patiently(
        () => api.remove(kind, guild.id, item.id),
        (seconds) => toast("Waiting on Discord", { description: `Deleting ${cfg.quote(item.name)} in ${seconds}s` }),
      )
        .then(() => {
          bulk.markDeleted(guild.id, kind, item.id);
          if (item.preview) URL.revokeObjectURL(item.preview);
          toast(`Deleted ${cfg.quote(item.name)}`);
        })
        .catch((error: Error) => {
          setItems((prev) => {
            if (prev.some((i) => i.key === key)) {
              return prev.map((i) => (i.key === key ? { ...i, status: undefined } : i));
            }
            const next = [...prev];
            next.splice(Math.min(index, next.length), 0, { ...item, status: undefined });
            return next;
          });
          toast.error(`Couldn't delete ${cfg.quote(item.name)}`, { description: error.message });
        });
    },
    [guild.id, kind, cfg],
  );

  const askDelete = () => {
    const targets = picked.filter((i) => !i.managed).map((i) => ({ key: i.key, id: i.id, name: i.name }));
    if (targets.length) bulk.prepareDelete({ guildId: guild.id, guildName: guild.name, kind, targets, skipped: picked.length - targets.length });
  };

  useEffect(() => {
    const onCommand = (e: Event) => {
      const cmd = (e as CustomEvent<PageCommand>).detail;
      if (cmd === "upload") uploader.open();
      if (cmd === "select-all") selectAll();
    };
    window.addEventListener(PAGE_COMMAND, onCommand);
    return () => window.removeEventListener(PAGE_COMMAND, onCommand);
  });

  // Jobs run outside this page, so catch up with what they did before it opened, then follow along.
  useEffect(() => {
    setItems((prev) => {
      const kept = prev.filter((i) => !i.id || !bulk.wasDeleted(i.id));
      const known = new Set(kept.flatMap((i) => [i.key, i.id]));
      return [...kept, ...bulk.extras(guild.id, kind).filter((i) => !known.has(i.key) && !known.has(i.id || i.key))];
    });
    const offs = [
      bulk.onAdded((gid, k, item, key) => {
        if (gid !== guild.id || k !== kind) return;
        setItems((prev) => (prev.some((i) => i.key === key) ? prev.map((i) => (i.key === key ? item : i)) : [...prev, item]));
      }),
      bulk.onDropped((keys) => setItems((prev) => prev.filter((i) => !keys.includes(i.key)))),
      bulk.onDeleted((gid, k, id) => {
        if (gid !== guild.id || k !== kind) return;
        const gone = itemsRef.current.find((i) => i.id === id)?.key;
        setSelectedKeys((keys) => (gone && keys.includes(gone) ? keys.filter((key) => key !== gone) : keys));
        setItems((prev) => prev.map((i) => (i.id === id ? { ...i, status: "removing" } : i)));
        window.setTimeout(() => setItems((prev) => prev.filter((i) => i.id !== id)), REMOVE_MS);
      }),
    ];
    return () => offs.forEach((off) => off());
  }, [guild.id, kind]);

  // The last picked item is gone (deleted, or unpicked in the panel): back to browsing.
  const hadPicked = useRef(false);
  useEffect(() => {
    if (selecting && hadPicked.current && !selectedKeys.length) setSelecting(false);
    hadPicked.current = selectedKeys.length > 0;
  }, [selecting, selectedKeys]);

  const openSearch = useCallback(() => {
    commandMenu.open({
      label: `Search ${cfg.plural}`,
      initial: query,
      search: (q) => {
        const needle = q.toLowerCase().replace(/^:|:$/g, "");
        return itemsRef.current
          .filter((i) => i.id && i.status !== "removing")
          .filter((i) => !needle || i.name.toLowerCase().includes(needle) || Boolean(i.tags?.toLowerCase().includes(needle)))
          .slice(0, 40)
          .map((i) => ({
            id: i.key,
            label: cfg.quote(i.name),
            detail: i.animated ? "Animated" : undefined,
            image: i.preview ?? cfg.imageUrl(i, 64) ?? undefined,
          }));
      },
      pick: (key) => {
        setQuery("");
        setFilter("all");
        setSelecting(false);
        setSelectedKeys([key]);
        requestAnimationFrame(() => gridRef.current?.querySelector(`[data-key="${key}"]`)?.scrollIntoView({ block: "nearest" }));
      },
      showAll: (q) => setQuery(q),
    });
  }, [cfg, query]);

  useShortcut("/", openSearch, { description: `Search ${cfg.plural}` });
  useShortcut("escape", clear, {
    description: "Deselect",
    when: () => selecting || (open !== null && isDesktop),
  });
  useShortcut("mod+a", selectAll, { description: `Select all ${cfg.plural}`, when: () => selectable.length > 0 });

  const pickAction = selectable.every((i) => chosen.has(i.key)) ? { label: "Clear", run: clear } : { label: "Select all", run: selectAll };
  const title = kind === "sticker" ? "Stickers" : "Emotes";
  const zipName = `${guild.name.replace(/[/\\:*?"<>|]+/g, " ").trim()} ${cfg.plural}`;

  return (
    <FileInput
      multiple
      // No box of its own: the page's flex column has to reach the grid, or it can't scroll.
      className="contents"
      accept={cfg.accept}
      controller={uploader}
      announcement={() => null}
      onValueChange={(_, details) => {
        if (details.reason === "paste" && isEditable(document.activeElement)) {
          details.cancel();
          return;
        }
        if (details.added.length) {
          const batch = [...details.added];
          details.cancel();
          void upload(batch);
        }
      }}
      onReject={() => toast.error(`Use ${cfg.acceptHint}`)}
    >
      <PageHeader icon={kind === "sticker" ? <StickerIcon /> : <SmileIcon />} title={title} count={count}>
        <SearchButton
          label={`Search ${cfg.plural}`}
          query={query}
          onOpen={openSearch}
          onClear={() => setQuery("")}
          className={headerSearch}
        />
        <Segmented label={`Filter ${cfg.plural}`} options={FILTERS} value={filter} onChange={setFilter} />
        {count ? (
          <Button
            variant="ghost"
            aria-pressed={selecting}
            onClick={() => (selecting ? clear() : setSelecting(true))}
            className="!h-7 !px-2 max-lg:ml-auto"
          >
            {selecting ? "Done" : "Select"}
          </Button>
        ) : null}
        <Button variant="primary" onClick={() => uploader.open()} className="!h-7 !px-2.5">
          <PlusIcon size={14} />
          Upload
        </Button>
      </PageHeader>

      <PageBody
        label={title}
        sideLabel="Details"
        desktop={isDesktop}
        side={
          selecting ? (
            <Selection
              cfg={cfg}
              items={picked}
              zipName={zipName}
              onRemove={(key) => setSelectedKeys((keys) => keys.filter((k) => k !== key))}
              action={pickAction}
              onDelete={askDelete}
            />
          ) : open && isDesktop ? (
            <Inspector key={open.key} cfg={cfg} item={open} onUpdate={update} onDelete={remove} onClose={clear} />
          ) : (
            <Overview kind={kind} guild={guild} used={used} />
          )
        }
      >
        {count === 0 ? (
          <div className="grid min-h-[50dvh] place-items-center px-6 text-center">
            <div className="max-w-[280px]">
              <p className="text-md font-semibold">No {cfg.plural} yet</p>
              <p className="mt-1 text-fg-2">Drop images here, paste one, or press Upload.</p>
              {kind === "emote" ? (
                <Button className="mt-5" render={<Link href={`/servers/${guild.id}/browse`} />}>
                  Browse emotes
                </Button>
              ) : null}
            </div>
          </div>
        ) : visible.length === 0 ? (
          <p className="px-6 py-24 text-center text-fg-2 [overflow-wrap:anywhere]">
            No {cfg.plural} match{query ? <> &ldquo;{query.trim()}&rdquo;</> : " this filter"}.
          </p>
        ) : (
          <TileGrid
            ref={gridRef}
            multiple
            toggles={selecting}
            aria-label={title}
            value={selectedKeys}
            followFocus={open !== null}
            onValueChange={(next, details) => {
              if (details.reason === "select" && next.length) setSelecting(true);
              setSelectedKeys(next);
            }}
            className={tileColumns(kind === "sticker")}
          >
            {visible.map((item, index) => (
              <Tile
                key={item.key}
                item={item}
                index={index}
                fresh={fresh.has(item.key)}
                selected={chosen.has(item.key)}
                selecting={selecting}
                cfg={cfg}
              />
            ))}
          </TileGrid>
        )}
      </PageBody>

      {!isDesktop && selecting ? (
        <SelectionBar count={picked.length} action={pickAction}>
          <Button
            variant="ghost"
            aria-label="Download"
            disabled={!picked.length}
            pendingAnnouncement="Downloading"
            onClick={() => downloadSelection(cfg, picked, zipName)}
            className="!size-8 !p-0"
          >
            <DownloadIcon />
          </Button>
          <Button variant="danger" aria-label="Delete" disabled={!picked.some((i) => !i.managed)} onClick={askDelete} className="!size-8 !p-0">
            <TrashIcon />
          </Button>
        </SelectionBar>
      ) : null}

      {!isDesktop ? <Sheet cfg={cfg} item={open} onUpdate={update} onDelete={remove} onClose={clear} /> : null}

      <DropOverlay />
    </FileInput>
  );
}

function Sheet({
  cfg,
  item,
  onUpdate,
  onDelete,
  onClose,
}: {
  cfg: KindConfig;
  item: Item | null;
  onUpdate: (key: string, fields: Fields) => Promise<void>;
  onDelete: (key: string) => void;
  onClose: () => void;
}) {
  const [sheet] = useState(createDrawerController);
  const [cached, setCached] = useState<Item | null>(item);
  if (item && item !== cached) setCached(item);
  const shown = item ?? cached;

  return (
    <Drawer
      side="bottom"
      driver="pointer"
      physics={{ response: 0.26, dampingRatio: 1 }}
      controller={sheet}
      open={item !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      onOpenChangeComplete={(open) => {
        if (!open) setCached(null);
      }}
    >
      <DrawerBackdrop className="fixed inset-0 z-40 m-0 border-0 bg-black/55 p-0" />
      <DrawerContent
        initialFocus="content"
        className="relative z-50 mx-auto flex h-fit max-h-[88dvh] w-full max-w-[440px] flex-col rounded-t-xl border-0 bg-overlay pb-[env(safe-area-inset-bottom)] shadow-(--shadow-float) outline-none"
      >
        <DrawerTitle className="sr-only">{shown ? cfg.quote(shown.name) : "Details"}</DrawerTitle>
        <div aria-hidden className="flex h-5 shrink-0 items-end justify-center">
          <span className="h-1 w-8 rounded-full bg-fg-3/50" />
        </div>
        <div className="flex min-h-0 flex-1 flex-col">
          {shown ? (
            <Inspector
              key={shown.key}
              cfg={cfg}
              item={shown}
              onUpdate={onUpdate}
              onDelete={(key) => {
                sheet.close();
                onDelete(key);
              }}
              onClose={() => sheet.close()}
              closeAction={
                <DrawerClose
                  aria-label="Close details"
                  className="pressable absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-concentric text-fg-3 [@media(hover:hover)]:hover:bg-hover [@media(hover:hover)]:hover:text-fg"
                >
                  <CloseIcon size={14} />
                </DrawerClose>
              }
            />
          ) : null}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
