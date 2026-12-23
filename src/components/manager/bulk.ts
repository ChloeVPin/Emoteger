"use client";

import { useSyncExternalStore } from "react";
import type { AssetKind, CatalogSource } from "@/lib/types";
import { type Budget, RateLimited, RequestFailed, Unreachable, api } from "./api";
import type { Fields, Item } from "./types";

/*
  Uploads, imports and deletes run here, outside React, so they survive closing the dialog and
  moving between pages. Pacing follows Discord's rate-limit headers: keep going until the
  allowance is used up, then wait exactly as long as Discord says. Nothing is dropped along the
  way: whatever didn't make it stays in the job until it's retried or dismissed.
*/

export type Target = {
  key: string;
  id: string;
  name: string;
  /** Imports only: where it comes from. */
  source?: CatalogSource;
  /** Uploads only: what to send, and the tile standing in for it meanwhile. */
  upload?: { fields: Fields & { image: string }; item: Item };
  /** Same key on every try, so a lost answer can't create a second copy. */
  once?: string;
};

export type BulkJob = {
  action: "delete" | "import" | "upload";
  phase: "confirm" | "running" | "done";
  open: boolean;
  guildId: string;
  guildName: string;
  kind: AssetKind;
  targets: Target[];
  /** Deletes only: selected items that can't be deleted. */
  skipped: number;
  /** Targets settled so far, whether they worked or not. */
  next: number;
  failures: { target: Target; reason: string }[];
  current: string | null;
  /** Why the job is paused, and the epoch ms when it goes on. */
  waiting: { reason: "rate-limit" | "no-answer"; until: number } | null;
  stopping: boolean;
  stopped: boolean;
  /** Set when the job gave up because trying the rest was pointless. */
  aborted: string | null;
};

type Input = Pick<BulkJob, "guildId" | "guildName" | "kind" | "targets">;

/** Seconds between tries when nobody answers. After the last one the job stops and says so. */
const NO_ANSWER_WAITS = [2, 5, 10, 20, 30];

let job: BulkJob | null = null;
/** Uploads that arrived while another job was running or waiting for an answer. */
let queue: BulkJob[] = [];
const listeners = new Set<() => void>();

const channel = <Args extends unknown[]>() => {
  const all = new Set<(...args: Args) => void>();
  return {
    emit: (...args: Args) => all.forEach((l) => l(...args)),
    on: (listener: (...args: Args) => void) => {
      all.add(listener);
      return () => void all.delete(listener);
    },
  };
};
const added = channel<[guildId: string, kind: AssetKind, item: Item, key: string]>();
const deleted = channel<[guildId: string, kind: AssetKind, id: string]>();
const dropped = channel<[keys: string[]]>();
const finished = channel<[job: BulkJob]>();

/*
  What changed this session, for pages that mount again with older data: ids that are gone, items
  that were created, and which catalog item each import became.
*/
const deletedIds = new Set<string>();
const created: { guildId: string; kind: AssetKind; item: Item }[] = [];
const imported = new Map<string, string>();

export const doneCount = (j: BulkJob) => j.next - j.failures.length;
/** What a retry would run: everything that failed, then everything that never got its turn. */
export const leftOver = (j: BulkJob) => [...j.failures.map((f) => f.target), ...j.targets.slice(j.next)];

const fresh = (input: Input, action: BulkJob["action"], phase: BulkJob["phase"], open: boolean): BulkJob => ({
  ...input,
  action,
  phase,
  open,
  skipped: 0,
  next: 0,
  failures: [],
  current: null,
  waiting: null,
  stopping: false,
  stopped: false,
  aborted: null,
});

function set(next: BulkJob | null) {
  job = next;
  listeners.forEach((l) => l());
}
const patch = (change: Partial<BulkJob>) => set({ ...job!, ...change });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Waits in short slices so Stop takes effect immediately. */
async function pause(seconds: number, reason: "rate-limit" | "no-answer") {
  const until = Date.now() + Math.max(0.25, seconds) * 1000;
  patch({ waiting: { reason, until } });
  while (Date.now() < until && !job!.stopping) await sleep(Math.min(250, until - Date.now()));
  patch({ waiting: null });
}

function markDeleted(guildId: string, kind: AssetKind, id: string) {
  deletedIds.add(id);
  deleted.emit(guildId, kind, id);
}

async function perform({ action, guildId, kind }: BulkJob, target: Target): Promise<Budget | null> {
  if (action === "delete") {
    let budget: Budget | null = null;
    try {
      ({ budget } = await api.remove(kind, guildId, target.id));
    } catch (error) {
      // Already gone (deleted elsewhere): that's the outcome we wanted.
      if (!(error instanceof RequestFailed && error.status === 404)) throw error;
    }
    markDeleted(guildId, kind, target.id);
    return budget;
  }
  target.once ??= crypto.randomUUID();
  const { data, budget } =
    action === "import"
      ? await api.importItem(guildId, target.source!, target.id, target.name, target.once)
      : await api.create(kind, guildId, target.upload!.fields, target.once);
  const item: Item = { ...data, key: action === "upload" ? target.key : data.id, preview: target.upload?.item.preview };
  created.push({ guildId, kind, item });
  if (action === "import") imported.set(`${guildId} ${target.key}`, data.id);
  added.emit(guildId, kind, item, target.key);
  return budget;
}

/** Sees one target through every wait. Resolves to false when Stop came first. */
async function settle(target: Target): Promise<Budget | null | false> {
  let misses = 0;
  for (;;) {
    try {
      return await perform(job!, target);
    } catch (error) {
      if (error instanceof RateLimited) await pause(error.retryAfter, "rate-limit");
      else if (error instanceof Unreachable && misses < NO_ANSWER_WAITS.length) await pause(NO_ANSWER_WAITS[misses++]!, "no-answer");
      else throw error;
      if (job!.stopping) return false;
    }
  }
}

const warnBeforeLeaving = (e: BeforeUnloadEvent) => e.preventDefault();

async function run() {
  window.addEventListener("beforeunload", warnBeforeLeaving);
  let refusals = 0;

  while (job!.next < job!.targets.length && !job!.stopping && !job!.aborted) {
    const target = job!.targets[job!.next]!;
    patch({ current: target.name });
    try {
      const budget = await settle(target);
      if (budget === false) break;
      refusals = 0;
      patch({ next: job!.next + 1 });
      // The allowance is used up: wait for its reset, unless there's nothing left to send.
      if (budget?.remaining === 0 && budget.resetAfter && job!.next < job!.targets.length) await pause(budget.resetAfter, "rate-limit");
    } catch (error) {
      const reason = (error as Error).message;
      // Not this item's fault, so it stays with the ones that never got their turn.
      if (error instanceof Unreachable) {
        patch({ aborted: reason });
        break;
      }
      patch({ next: job!.next + 1, failures: [...job!.failures, { target, reason }] });
      const status = error instanceof RequestFailed ? error.status : 0;
      refusals = status === 403 || status >= 500 ? refusals + 1 : 0;
      if (/maximum number/i.test(reason)) patch({ aborted: `This server has no ${job!.kind} slots left` });
      // The same door closed three times running: the rest won't get through either.
      else if (refusals >= 3) patch({ aborted: reason });
    }
  }

  window.removeEventListener("beforeunload", warnBeforeLeaving);
  const end: BulkJob = { ...job!, phase: "done", current: null, waiting: null, stopped: job!.stopping, stopping: false };
  if (leftOver(end).length) return set({ ...end, open: true });
  if (end.open) set(end);
  else {
    set(null);
    finished.emit(end);
  }
  startNext();
}

function start(next: BulkJob) {
  set(next);
  void run();
}

function startNext() {
  if (job && (job.phase !== "done" || leftOver(job).length)) return;
  const next = queue.shift();
  if (next) start(next);
}

export const bulk = {
  current: () => job,
  /** Deletes ask first. */
  prepareDelete(input: Input & { skipped: number }) {
    if (job?.phase === "running") return patch({ open: true });
    set({ ...fresh(input, "delete", "confirm", true), skipped: input.skipped });
  },
  confirm() {
    if (job?.phase === "confirm") start({ ...job, phase: "running" });
  },
  /** Imports start straight away: picking emotes and pressing Add is the confirmation. */
  importNow(input: Input) {
    if (job?.phase === "running") return false;
    start(fresh(input, "import", "running", true));
    return true;
  },
  /** Uploads run quietly behind their tiles, and line up behind whatever is already going. */
  upload(input: Input) {
    const same = (j: BulkJob) => j.action === "upload" && j.guildId === input.guildId && j.kind === input.kind;
    if (job?.phase === "running" && same(job) && !job.stopping) return patch({ targets: [...job.targets, ...input.targets] });
    queue.push(fresh(input, "upload", "running", false));
    startNext();
  },
  /** Picks up what failed or never got its turn. */
  retry() {
    if (job?.phase !== "done") return;
    start(fresh({ ...job, targets: leftOver(job) }, job.action, "running", true));
  },
  stop() {
    if (job?.phase === "running") patch({ stopping: true });
  },
  setOpen(open: boolean) {
    if (!job) return;
    // Closing before it starts, or after it ends, is the same as dismissing it.
    if (open || job.phase === "running") return patch({ open });
    const given = job.action === "upload" ? leftOver(job).map((t) => t.key) : [];
    set(null);
    if (given.length) dropped.emit(given);
    startNext();
  },
  markDeleted,
  onAdded: added.on,
  onDeleted: deleted.on,
  /** Uploads that were given up on, by key, so their tiles can go. */
  onDropped: dropped.on,
  /** A job that ended well with its dialog closed. */
  onFinished: finished.on,
  wasDeleted: (id: string) => deletedIds.has(id),
  wasImported(guildId: string, key: string) {
    const id = imported.get(`${guildId} ${key}`);
    return id !== undefined && !deletedIds.has(id);
  },
  /** Items a page loaded earlier wouldn't know about: created this session, or still uploading. */
  extras(guildId: string, kind: AssetKind): Item[] {
    const jobs = [job, ...queue].filter((j) => j?.action === "upload" && j.guildId === guildId && j.kind === kind) as BulkJob[];
    return [
      ...created.filter((c) => c.guildId === guildId && c.kind === kind && !deletedIds.has(c.item.id)).map((c) => c.item),
      ...jobs.flatMap(leftOver).map((t) => t.upload!.item),
    ];
  },
};

export function useBulk() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    bulk.current,
    () => null,
  );
}

/** Re-renders on an interval while `active`, for live countdowns. */
export function useNow(active: boolean, every = 250) {
  return useSyncExternalStore(
    (l) => {
      if (!active) return () => {};
      const id = window.setInterval(l, every);
      return () => window.clearInterval(id);
    },
    () => (active ? Math.floor(Date.now() / every) * every : 0),
    () => 0,
  );
}
