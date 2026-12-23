"use client";

import { createLocalStorage } from "@ui-sdk/core";
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@ui-sdk/react/alert-dialog";
import { useShortcut } from "@ui-sdk/react/shortcuts";
import { toast } from "@ui-sdk/react/toast";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { NAME_PATTERN, sanitizeName, uniqueName } from "@/lib/names";
import {
  type AssetKind,
  type CatalogCategory,
  type CatalogItem,
  type CatalogPage,
  type CatalogSource,
  type GuildDetail,
  type Pack,
  SOURCE_KIND,
} from "@/lib/types";
import { Button } from "../button";
import { SearchButton, commandMenu } from "../command-menu";
import { CheckIcon, ChevronsIcon, CompassIcon } from "../icons";
import { bulk, useBulk } from "../manager/bulk";
import { Overview } from "../manager/overview";
import { Segmented } from "../manager/segmented";
import type { Filter, Item } from "../manager/types";
import { CheckMark, TileName, tileClass, tileImage } from "../manager/tile";
import { useMediaQuery } from "../manager/use-media-query";
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItemIndicator,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
  itemClass,
  popupClass,
} from "../menu";
import { backdropClass, dialogButton, dialogClass } from "../dialog-class";
import { PageBody, PageHeader, headerSearch, tileColumns } from "../page";
import { PickedList, SelectionBar } from "../picked";
import { TilesSkeleton } from "../skeletons";
import { Slots, countOf } from "../slots";
import { TileGrid, TileGridItem } from "../tile-grid-parts";
import { PackDetails, PackGrid } from "./packs";

const SOURCES: Record<AssetKind, { value: CatalogSource; label: string }[]> = {
  emote: [
    { value: "emojigg", label: "emoji.gg" },
    { value: "7tv", label: "7TV" },
  ],
  sticker: [
    { value: "noto", label: "Noto" },
    { value: "fluent", label: "Fluent" },
  ],
};

const SOURCE_NAME: Record<CatalogSource, string> = { emojigg: "emoji.gg", "7tv": "7TV", noto: "Google Noto", fluent: "Fluent Emoji" };

const ageStorage = createLocalStorage("emoteger:age-confirmed");

const MODE_OPTIONS = [
  { value: "packs" as const, label: "Packs" },
  { value: "emote" as const, label: "Emotes" },
  { value: "sticker" as const, label: "Stickers" },
];

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "Static and animated" },
  { value: "static", label: "Static only" },
  { value: "animated", label: "Animated only" },
];

const ALL = "__all__";

const keyOf = (i: Pick<CatalogItem, "source" | "id">) => `${i.source}:${i.id}`;

const PAGE_TTL = 5 * 60 * 1000;
const pageCache = new Map<string, { at: number; page: CatalogPage }>();
let categoryCache: CatalogCategory[] | null = null;

const brokenKeys = new Set<string>();
function reportBroken(item: CatalogItem) {
  const key = keyOf(item);
  if (brokenKeys.has(key)) return;
  brokenKeys.add(key);
  void fetch("/api/catalog/broken", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ source: item.source, id: item.id }),
  }).catch(() => {});
}

function CatalogTile({
  item,
  index,
  selected,
  added,
  onBroken,
  large,
}: {
  large: boolean;
  item: CatalogItem;
  index: number;
  selected: boolean;
  added: boolean;
  onBroken: (item: CatalogItem) => void;
}) {
  const [hover, setHover] = useState(false);
  const img = tileImage(large);
  return (
    <li className="min-w-0">
      <TileGridItem
        value={keyOf(item)}
        label={item.name}
        index={index}
        disabled={added}
        aria-label={item.name}
        title={`${item.name}${item.author ? ` · by ${item.author}` : ""}`}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        className={`${tileClass} data-disabled:pointer-events-none`}
      >
        <span className={`relative grid w-full place-items-center ${large ? "h-20" : "h-11"}`}>
          <img
            src={item.preview}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={() => onBroken(item)}
            className={`${img} ${added ? "opacity-35" : ""} ${hover && item.animatedPreview ? "invisible" : ""}`}
          />
          {hover && item.animatedPreview ? (
            <img src={item.animatedPreview} alt="" draggable={false} className={`absolute ${img}`} />
          ) : null}
        </span>
        <TileName>{added ? "Added" : item.name}</TileName>
        {selected || added ? (
          <span aria-hidden className={`absolute top-1.5 right-1.5 ${added ? "text-fg-3" : ""}`}>
            {added ? <CheckIcon size={12} /> : <CheckMark on />}
          </span>
        ) : null}
      </TileGridItem>
    </li>
  );
}

function Choices({ label, value, onChange, options }: { label: string; value: string; onChange: (id: string) => void; options: CatalogCategory[] }) {
  return (
    <MenuGroup className="not-first:mt-1 not-first:border-t not-first:border-line not-first:pt-1">
      <MenuGroupLabel className="px-2 pt-1.5 pb-1 text-xs font-medium text-fg-3">{label}</MenuGroupLabel>
      <MenuRadioGroup value={value} onValueChange={(id) => onChange(String(id))}>
        {options.map((o) => (
          <MenuRadioItem key={o.id} value={o.id} label={o.name} closeOnSelect className={itemClass}>
            <span className="flex-1">{o.name}</span>
            {o.count ? <span className="tabular text-xs text-fg-3">{o.count.toLocaleString()}</span> : null}
            <span className="size-3.5">
              <MenuItemIndicator>
                <CheckIcon size={14} />
              </MenuItemIndicator>
            </span>
          </MenuRadioItem>
        ))}
      </MenuRadioGroup>
    </MenuGroup>
  );
}

/**
 * What the server has right now: what the page loaded with, plus what changed since. Uploads still
 * on their way count too, under their key until they have an id.
 */
function ownedNow(guildId: string, kind: AssetKind, loaded: Omit<Item, "key">[]) {
  const here = loaded.filter((i) => !bulk.wasDeleted(i.id));
  const known = new Set(here.map((i) => i.id));
  return [...here.map((i) => ({ ...i, key: i.id })), ...bulk.extras(guildId, kind).filter((i) => !known.has(i.id))].map(({ id, key, name, animated }) => ({ id: id || key, name, animated }));
}

export function Browse({
  guild,
  existing,
  existingStickers,
  packs,
}: {
  guild: GuildDetail;
  existing: Omit<Item, "key">[];
  existingStickers: Omit<Item, "key">[];
  packs: Pack[];
}) {
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const [kind, setKind] = useState<AssetKind>("emote");
  const [mode, setMode] = useState<"packs" | "browse">(packs.length ? "packs" : "browse");
  const [packId, setPackId] = useState<string | null>(null);
  const pack = packs.find((p) => p.id === packId) ?? null;
  const [source, setSource] = useState<CatalogSource>("emojigg");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [category, setCategory] = useState<CatalogCategory | null>(null);
  const [categories, setCategories] = useState<CatalogCategory[]>(() => categoryCache ?? []);
  const [initial] = useState(() => {
    const hit = pageCache.get(`/api/catalog?${new URLSearchParams({ source: "emojigg", q: "", page: "1", animated: "all" })}`);
    return hit && Date.now() - hit.at <= PAGE_TTL ? hit.page : null;
  });
  const [items, setItems] = useState<CatalogItem[]>(() => initial?.items ?? []);
  const [nextPage, setNextPage] = useState<number | null>(() => (initial ? initial.nextPage : 1));
  const [state, setState] = useState<"loading" | "ready" | "more" | "error">(() => (initial ? "ready" : "loading"));
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Map<string, CatalogItem>>(() => new Map());
  const [owned, setOwned] = useState(() => ({ emote: ownedNow(guild.id, "emote", existing), sticker: ownedNow(guild.id, "sticker", existingStickers) }));
  const [retry, setRetry] = useState(0);
  const [broken, setBroken] = useState<Set<string>>(() => new Set(brokenKeys));
  const dq = useDeferredValue(query);
  const job = useBulk();
  const busy = job?.phase === "running";
  const sentinel = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);

  const used = useMemo(() => ({ emote: countOf(owned.emote), sticker: countOf(owned.sticker) }), [owned]);
  const adding = useMemo(() => countOf(selected.values()), [selected]);
  const picking = selected.size;
  const overLimit =
    kind === "sticker"
      ? owned.sticker.length + picking > guild.stickerLimit
      : used.emote.static + adding.static > guild.limit || used.emote.animated + adding.animated > guild.limit;

  const params = useCallback(
    (page: number) =>
      new URLSearchParams({
        source,
        q: dq.trim(),
        page: String(page),
        animated: filter,
        ...(source === "emojigg" && category ? { category: category.id } : {}),
        ...(source === "emojigg" && category?.adult ? { nsfw: "1" } : {}),
      }),
    [source, dq, filter, category],
  );

  const load = useCallback(
    async (page: number) => {
      request.current?.abort();
      const controller = new AbortController();
      request.current = controller;
      const url = `/api/catalog?${params(page)}`;
      const hit = pageCache.get(url);
      if (!hit || Date.now() - hit.at > PAGE_TTL) setState(page === 1 ? "loading" : "more");
      try {
        let body: CatalogPage;
        if (hit && Date.now() - hit.at <= PAGE_TTL) {
          body = hit.page;
        } else {
          const res = await fetch(url, { signal: controller.signal });
          if (res.status === 401) return void (window.location.href = "/api/auth/reset");
          const json = (await res.json()) as CatalogPage & { error?: string };
          if (!res.ok) throw new Error(json.error ?? "Something went wrong");
          body = { items: json.items, nextPage: json.nextPage };
          pageCache.set(url, { at: Date.now(), page: body });
        }
        setItems((prev) => {
          if (page === 1) return body.items;
          const seen = new Set(prev.map(keyOf));
          return [...prev, ...body.items.filter((i) => !seen.has(keyOf(i)))];
        });
        setNextPage(body.nextPage);
        setState("ready");
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        setError((e as Error).message);
        setState("error");
      }
    },
    [params],
  );

  useEffect(() => {
    const id = window.setTimeout(() => void load(1), dq === query ? 0 : 250);
    return () => window.clearTimeout(id);
  }, [load, dq, query, retry]);

  useEffect(() => {
    if (source !== "emojigg" || categories.length) return;
    fetch("/api/catalog?categories=1&v=3")
      .then((r) => (r.ok ? r.json() : []))
      .then((list: CatalogCategory[]) => {
        if (list.length) categoryCache = list;
        setCategories(list);
      })
      .catch(() => {});
  }, [source, categories.length]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || state !== "ready" || !nextPage || nextPage === 1) return;
    const io = new IntersectionObserver((entries) => entries[0]?.isIntersecting && void load(nextPage), { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [state, nextPage, load]);

  useEffect(() => {
    const offs = [
      bulk.onAdded((gid, k, { id, name, animated }, key) => {
        if (gid === guild.id) setOwned((prev) => ({ ...prev, [k]: [...prev[k].filter((e) => e.id !== key), { id, name, animated }] }));
      }),
      bulk.onDropped((keys) =>
        setOwned((prev) => ({ emote: prev.emote.filter((e) => !keys.includes(e.id)), sticker: prev.sticker.filter((e) => !keys.includes(e.id)) })),
      ),
      bulk.onDeleted((gid, k, id) => {
        if (gid === guild.id) setOwned((prev) => ({ ...prev, [k]: prev[k].filter((e) => e.id !== id) }));
      }),
    ];
    return () => offs.forEach((off) => off());
  }, [guild.id]);
  /** Imported this session and still there. Changes along with `owned`. */
  const isAdded = useCallback((key: string) => bulk.wasImported(guild.id, key), [guild.id]);

  const markBroken = useCallback((item: CatalogItem) => {
    const key = keyOf(item);
    reportBroken(item);
    setBroken((prev) => (prev.has(key) ? prev : new Set(prev).add(key)));
    setSelected((prev) => {
      if (!prev.has(key)) return prev;
      const next = new Map(prev);
      next.delete(key);
      return next;
    });
  }, []);

  const visible = useMemo(() => items.filter((i) => !broken.has(keyOf(i))), [items, broken]);
  const visibleMap = useMemo(() => new Map(visible.map((i) => [keyOf(i), i])), [visible]);

  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  const toggle = useCallback((item: CatalogItem) => {
    const next = new Map(selectedRef.current);
    const key = keyOf(item);
    if (next.has(key)) next.delete(key);
    else next.set(key, item);
    selectedRef.current = next;
    setSelected(next);
  }, []);

  const openSearch = useCallback(() => {
    const seen = new Map<string, CatalogItem>();
    commandMenu.open({
      label: `Search ${SOURCE_NAME[source]}`,
      initial: query,
      search: async (q, signal) => {
        const params = new URLSearchParams({
          source,
          q,
          page: "1",
          animated: filter,
          ...(source === "emojigg" && category ? { category: category.id } : {}),
          ...(source === "emojigg" && category?.adult ? { nsfw: "1" } : {}),
        });
        const res = await fetch(`/api/catalog?${params}`, { signal });
        if (!res.ok) return [];
        const page = (await res.json()) as CatalogPage;
        return page.items
          .filter((i) => !broken.has(keyOf(i)) && !isAdded(keyOf(i)))
          .slice(0, 30)
          .map((i) => {
            seen.set(keyOf(i), i);
            return { id: keyOf(i), label: i.name, detail: i.author ?? undefined, image: i.preview };
          });
      },
      pick: (key) => {
        const item = seen.get(key);
        if (item) toggle(item);
        return true;
      },
      isSelected: (key) => selectedRef.current.has(key),
      showAll: (q) => setQuery(q),
    });
  }, [source, query, filter, category, broken, isAdded, toggle]);

  useShortcut("/", openSearch, {
    description: `Search ${SOURCE_NAME[source]}`,
    when: () => mode === "browse",
  });

  const add = () => {
    if (!picking || overLimit) return;
    const taken = new Set(owned[kind].map((e) => e.name.toLowerCase()));
    const targets = [...selected.values()].map((item) => {
      const base =
        kind === "sticker"
          ? item.name.slice(0, 30)
          : NAME_PATTERN.test(item.name)
            ? item.name
            : sanitizeName(item.name);
      let name = kind === "sticker" ? base : uniqueName(base, taken);
      for (let i = 2; kind === "sticker" && taken.has(name.toLowerCase()); i++) name = `${base.slice(0, 30 - String(i).length - 1)} ${i}`;
      taken.add(name.toLowerCase());
      return { key: keyOf(item), id: item.id, name, source: item.source };
    });
    if (bulk.importNow({ guildId: guild.id, guildName: guild.name, kind, targets })) setSelected(new Map());
    else toast("Another job is still running", { description: "Wait for it to finish, then add these." });
  };

  const [askAge, setAskAge] = useState<CatalogCategory | null>(null);
  const chooseCategory = (c: CatalogCategory | null) => {
    if (!c?.adult) return setCategory(c);
    if (ageStorage.get() === "1") setCategory(c);
    else setAskAge(c);
  };

  const switchSource = (s: CatalogSource) => {
    setSource(s);
    setCategory(null);
    setItems([]);
  };

  const switchKind = (k: AssetKind) => {
    if (k === kind) return;
    setKind(k);
    setSelected(new Map());
    setFilter("all");
    switchSource(SOURCES[k][0]!.value);
  };

  const selectedKeys = useMemo(() => [...selected.keys()], [selected]);

  const clear = {
    label: "Clear",
    run: () => {
      selectedRef.current = new Map();
      setSelected(new Map());
    },
  };
  const noun = (n: number) => (kind === "sticker" ? (n === 1 ? "sticker" : "stickers") : n === 1 ? "emote" : "emotes");

  const view = [
    SOURCES[kind].find((s) => s.value === source)!.label,
    category?.name,
    filter === "all" ? null : filter === "static" ? "Static" : "Animated",
  ];

  return (
    <>
      <PageHeader icon={<CompassIcon />} title="Browse">
        <Segmented
          label="Type"
          options={MODE_OPTIONS}
          value={mode === "packs" ? "packs" : kind}
          onChange={(v) => {
            if (v === "packs") return setMode("packs");
            setMode("browse");
            switchKind(v);
          }}
        />
        {mode === "browse" ? (
          <>
            <Menu>
              <MenuTrigger className="pressable inline-flex h-7 max-w-52 min-w-0 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-fg-2 data-open:bg-hover data-open:text-fg max-sm:ml-auto [@media(hover:hover)]:hover:bg-hover [@media(hover:hover)]:hover:text-fg">
                <span className="truncate">
                  <span className="sr-only">Showing </span>
                  {view.filter(Boolean).join(" · ")}
                </span>
                <ChevronsIcon size={12} className="shrink-0 text-fg-3" />
              </MenuTrigger>
              <MenuContent sideOffset={6} align="end" className={`${popupClass} max-h-[min(440px,var(--available-height))] overflow-y-auto`}>
                <Choices label="Source" value={source} onChange={(v) => switchSource(v as CatalogSource)} options={SOURCES[kind].map((s) => ({ id: s.value, name: s.label }))} />
                {kind === "emote" ? (
                  <Choices label="Show" value={filter} onChange={(v) => setFilter(v as Filter)} options={FILTERS.map((f) => ({ id: f.value, name: f.label }))} />
                ) : null}
                {source === "emojigg" && categories.length ? (
                  // Controlled: an adult category only takes effect once the age prompt is answered.
                  <Choices
                    label="Category"
                    value={category?.id ?? ALL}
                    onChange={(id) => chooseCategory(categories.find((c) => c.id === id) ?? null)}
                    options={[{ id: ALL, name: "All categories" }, ...categories]}
                  />
                ) : null}
              </MenuContent>
            </Menu>
            <SearchButton
              label={`Search ${SOURCE_NAME[source]}`}
              query={query}
              onOpen={openSearch}
              onClear={() => setQuery("")}
              className={headerSearch}
            />
          </>
        ) : null}
      </PageHeader>

      {mode === "packs" ? (
        <PageBody
          label="Packs"
          sideLabel="Pack"
          desktop={isDesktop}
          side={
            isDesktop && pack ? (
              <PackDetails key={pack.id} pack={pack} guild={guild} owned={owned} busy={busy} />
            ) : (
              <Overview kind="emote" guild={guild} used={used.emote} />
            )
          }
        >
          {!isDesktop && pack ? (
            <div className="mb-3 overflow-hidden rounded-lg bg-surface lg:hidden">
              <PackDetails pack={pack} guild={guild} owned={owned} busy={busy} />
            </div>
          ) : null}
          <PackGrid packs={packs} selected={packId} onSelect={setPackId} />
        </PageBody>
      ) : (
        <PageBody
          label="Results"
          sideLabel="Selection"
          desktop={isDesktop}
          side={
            <>
              <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4 [scrollbar-width:thin]">
                <Slots kind={kind} guild={guild} used={used[kind]} adding={adding} />
                {picking ? (
                  <PickedList
                    items={[...selected.values()].map((i) => ({ key: keyOf(i), name: i.name, src: i.preview }))}
                    onRemove={(key) => toggle(selected.get(key)!)}
                    action={clear}
                  />
                ) : null}
              </div>
              <div className="border-t border-line p-4">
                <Button variant="primary" className="w-full" disabled={!picking || overLimit || busy} onClick={add}>
                  {picking ? `Add ${picking} ${noun(picking)}` : `Add ${noun(2)}`}
                </Button>
                <p className="mt-3 text-xs text-fg-3">
                  {kind === "sticker"
                    ? "Noto Animated Emoji by Google (CC BY 4.0) and Fluent Emoji by Microsoft (MIT)."
                    : "Uploaded by the communities of emoji.gg and 7TV. Credit their creators."}
                </p>
              </div>
            </>
          }
        >
          {state === "loading" ? (
            <TilesSkeleton large={kind === "sticker"} />
          ) : state === "error" && items.length === 0 ? (
            <div className="grid min-h-[40dvh] place-items-center px-6 text-center">
              <div>
                <p className="text-md font-semibold">{SOURCE_NAME[source]} didn&rsquo;t answer</p>
                <p className="mt-1 text-fg-2">{error}. Your server isn&rsquo;t affected.</p>
                <Button className="mt-5" onClick={() => setRetry((n) => n + 1)}>
                  Try again
                </Button>
              </div>
            </div>
          ) : visible.length === 0 && state !== "more" ? (
            <p className="px-6 py-24 text-center text-fg-2 [overflow-wrap:anywhere]">
              Nothing on {SOURCE_NAME[source]} matches{query ? <> &ldquo;{query.trim()}&rdquo;</> : " this filter"}.
            </p>
          ) : (
            <>
              <TileGrid
                multiple
                toggles
                aria-label={`${SOURCE_NAME[source]} catalog`}
                value={selectedKeys}
                onValueChange={(keys) => {
                  const map = new Map<string, CatalogItem>();
                  for (const key of keys) {
                    const item = selectedRef.current.get(key) ?? visibleMap.get(key);
                    if (item) map.set(key, item);
                  }
                  selectedRef.current = map;
                  setSelected(map);
                }}
                className={tileColumns(kind === "sticker")}
              >
                {visible.map((item, index) => (
                  <CatalogTile
                    key={keyOf(item)}
                    item={item}
                    index={index}
                    selected={selected.has(keyOf(item))}
                    added={isAdded(keyOf(item))}
                    onBroken={markBroken}
                    large={kind === "sticker"}
                  />
                ))}
              </TileGrid>
              <div ref={sentinel} className="flex h-16 items-center justify-center text-xs text-fg-3">
                {state === "more" ? <span className="spinner" aria-label="Loading more" /> : null}
                {state === "error" ? (
                  <Button variant="ghost" onClick={() => nextPage && void load(nextPage)}>
                    Couldn&rsquo;t load more. Try again
                  </Button>
                ) : null}
              </div>
            </>
          )}
        </PageBody>
      )}

      {!isDesktop && mode === "browse" && picking ? (
        <SelectionBar count={picking} note={overLimit ? "Not enough slots" : null} action={clear}>
          <Button variant="primary" disabled={overLimit || busy} onClick={add}>
            Add {picking}
          </Button>
        </SelectionBar>
      ) : null}

      <AlertDialog
        open={askAge !== null}
        onOpenChange={(open, details) => {
          if (!open) {
            if (details.returnValue === "confirm" && askAge) {
              ageStorage.set("1");
              setCategory(askAge);
            }
            setAskAge(null);
          }
        }}
      >
        <AlertDialogBackdrop className={backdropClass} />
        <AlertDialogContent className={dialogClass}>
          <AlertDialogTitle className="display text-md font-semibold">Are you 18 or older?</AlertDialogTitle>
          <AlertDialogDescription className="mt-1.5 text-fg-2">
            The NSFW category has sexual and explicit emotes uploaded to emoji.gg. Anything you add will be visible to
            everyone in your server. We&rsquo;ll remember your answer on this device.
          </AlertDialogDescription>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <AlertDialogClose className={dialogButton}>Cancel</AlertDialogClose>
            <AlertDialogClose value="confirm" data-agent-confirm="Shows adult (18+) emotes from emoji.gg" className={dialogButton}>
              I&rsquo;m 18 or older
            </AlertDialogClose>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
