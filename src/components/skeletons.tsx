"use client";

import Link from "next/link";
import { Logo } from "./logo";
import { usePathname } from "next/navigation";
import { CompassIcon, SmileIcon, StickerIcon } from "./icons";
import type { Section } from "./manager/sections";
import { PageBody, PageHeader, headerSearch, tileColumns } from "./page";

/*
  Loading frames for route changes. Each one uses the same boxes, sizes and spacing as the
  page it stands in for, so the swap to real content doesn't shift anything. Only the parts
  that depend on data pulse; everything structural is already in place.
*/

const pulse = "animate-pulse motion-reduce:animate-none bg-raised";

function Block({ className = "", delay = 0 }: { className?: string; delay?: number }) {
  return <span aria-hidden className={`block ${pulse} ${className}`} style={delay ? { animationDelay: `${delay}ms` } : undefined} />;
}

function HeaderFrame() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg [padding-top:env(safe-area-inset-top)]">
      <div className="flex h-12 items-center gap-1.5 px-3 sm:px-4">
        <Link href="/servers" aria-label="All servers" className="pressable grid size-8 shrink-0 place-items-center rounded-md">
          <Logo size={22} />
        </Link>
        <div className="ml-auto flex shrink-0 items-center gap-2 pl-2">
          <Block className="size-6 rounded-full" />
        </div>
      </div>
    </header>
  );
}

export function TilesSkeleton({ large = false }: { large?: boolean }) {
  return (
    <ul aria-hidden className={tileColumns(large)}>
      {Array.from({ length: large ? 18 : 42 }, (_, i) => {
        const delay = (i % 7) * 90;
        return (
          <li key={i} className="flex aspect-square flex-col items-center justify-center gap-2 pt-2 pb-1.5">
            <Block delay={delay} className={`rounded-lg ${large ? "size-20" : "size-11"}`} />
            <Block delay={delay} className="h-2 w-12 rounded-full" />
          </li>
        );
      })}
    </ul>
  );
}

function PanelSkeleton({ rows }: { rows: number }) {
  return (
    <div aria-hidden className="flex flex-col gap-5 p-4">
      <div className="flex items-center gap-3">
        <Block className="size-8 rounded-md" />
        <Block className="h-3 w-32 rounded-full" />
      </div>
      <div className="flex flex-col gap-4">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i}>
            <div className="flex h-6 items-center justify-between">
              <Block className="h-2.5 w-14 rounded-full" />
              <Block className="h-2.5 w-10 rounded-full" />
            </div>
            <Block className="mt-1 h-[3px] w-full rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Page contents only: the sidebar and the frame around it live in the layout and stay on screen. */
export function LibrarySkeleton({ section }: { section: Section }) {
  const sticker = section === "sticker";
  const browse = section === "browse";
  const title = sticker ? "Stickers" : browse ? "Browse" : "Emotes";
  return (
    <div role="status" aria-label="Loading" className="contents">
      <PageHeader icon={sticker ? <StickerIcon /> : browse ? <CompassIcon /> : <SmileIcon />} title={title}>
        {browse ? null : <Block className={`h-7 rounded-md ${headerSearch}`} />}
        <Block className="h-7 w-[176px] rounded-md" />
        {browse ? null : <Block className="h-7 w-[134px] rounded-md max-lg:ml-auto" />}
      </PageHeader>
      <PageBody label={title} sideLabel="Details" desktop={false} side={<PanelSkeleton rows={sticker ? 1 : 2} />}>
        <TilesSkeleton large={sticker} />
      </PageBody>
    </div>
  );
}

export function ServersSkeleton() {
  return (
    <div role="status" aria-label="Loading">
      <HeaderFrame />
      <main className="mx-auto max-w-[600px] px-4 pt-10 pb-24 sm:pt-16">
        <h1 className="display px-3 text-lg font-semibold">Servers</h1>
        <ul aria-hidden className="mt-6 rounded-lg bg-surface p-1.5">
          {Array.from({ length: 4 }, (_, i) => (
            <li key={i} className="flex h-11 items-center gap-3 rounded-concentric pr-2 pl-1.5">
              <Block delay={i * 90} className="size-8 rounded-concentric" />
              <Block delay={i * 90} className={`h-3 rounded-full ${["w-40", "w-28", "w-52", "w-36"][i]}`} />
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}

/** Entering or switching servers: the whole shell is new, so the sidebar waits too. */
function ServerShellSkeleton({ section }: { section: Section }) {
  return (
    <div role="status" aria-label="Loading" className="flex min-h-dvh flex-col bg-base lg:grid lg:h-dvh lg:grid-cols-[232px_minmax(0,1fr)] lg:overflow-hidden">
      <aside aria-hidden className="hidden flex-col gap-2 px-2 pt-2 lg:flex">
        <span className="flex h-8 items-center gap-2 px-1.5">
          <Block className="size-5 rounded-sm" />
          <Block className="h-3 w-28 rounded-full" />
        </span>
        <Block className="mt-2 h-7 w-full rounded-sm opacity-60" />
        <div className="mt-3 flex flex-col gap-1.5">
          {[0, 1, 2].map((i) => (
            <Block key={i} delay={i * 90} className="h-7 w-full rounded-sm opacity-60" />
          ))}
        </div>
      </aside>
      <div aria-hidden className="sticky top-0 z-30 flex h-12 items-center gap-2 border-b border-line bg-base px-3 lg:hidden">
        <Block className="size-5 rounded-sm" />
        <Block className="h-3 w-32 rounded-full" />
      </div>
      <main className="flex min-w-0 flex-1 flex-col bg-bg lg:my-2 lg:mr-2 lg:min-h-0 lg:overflow-hidden lg:rounded-lg lg:shadow-(--shadow-panel)">
        <LibrarySkeleton section={section} />
      </main>
    </div>
  );
}

/** One loading boundary for /servers/*: picks the frame that matches where you're going. */
export function ServersLoading() {
  const path = usePathname();
  const match = /^\/servers\/(\d+)(\/stickers|\/browse)?/.exec(path);
  if (!match) return <ServersSkeleton />;
  const section: Section = match[2] === "/stickers" ? "sticker" : match[2] === "/browse" ? "browse" : "emote";
  return <ServerShellSkeleton section={section} />;
}
