"use client";

import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@ui-sdk/react/alert-dialog";
import { Progress, ProgressIndicator, ProgressTrack } from "@ui-sdk/react/progress";
import { toast } from "@ui-sdk/react/toast";
import { useEffect } from "react";
import { Button } from "./button";
import { backdropClass, dialogButton, dialogClass } from "./dialog-class";
import { type BulkJob, bulk, doneCount, leftOver, useBulk, useNow } from "./manager/bulk";
import { HoldToDelete } from "./manager/hold-button";
import { KINDS } from "./manager/kinds";

const fmt = (ms: number) => {
  const s = Math.max(1, Math.ceil(ms / 1000 - 0.05));
  return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : `${s}s`;
};

const VERBS = {
  upload: { doing: "Uploading", did: "Uploaded", infinitive: "upload" },
  import: { doing: "Adding", did: "Added", infinitive: "add" },
  delete: { doing: "Deleting", did: "Deleted", infinitive: "delete" },
};

const title = "display text-md font-semibold";

function Header({ children, job }: { children: string; job: BulkJob }) {
  const waiting = job.waiting !== null;
  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <AlertDialogTitle className={title}>{children}</AlertDialogTitle>
        <span className="tabular shrink-0 text-fg-3">
          <span className="text-fg">{doneCount(job)}</span> of {job.targets.length}
        </span>
      </div>
      <Progress aria-label={children} value={doneCount(job)} min={0} max={Math.max(1, job.targets.length)} className="mt-4">
        <ProgressTrack className="h-1.5 w-full overflow-hidden rounded-full bg-line">
          <ProgressIndicator
            className={`h-full rounded-full transition-[width,background-color] duration-300 ease-[var(--ease-out)] motion-reduce:transition-none ${
              waiting ? "bg-fg-3" : "bg-fg"
            }`}
          />
        </ProgressTrack>
      </Progress>
    </>
  );
}

function Confirm({ job }: { job: BulkJob }) {
  const cfg = KINDS[job.kind];
  const total = job.targets.length;
  const what = total === 1 ? cfg.quote(job.targets[0]!.name) : `${total} ${cfg.plural}`;
  return (
    <>
      <AlertDialogTitle className={`${title} [overflow-wrap:anywhere]`}>Delete {what}?</AlertDialogTitle>
      <AlertDialogDescription className="mt-1.5 text-fg-2">
        {total === 1 ? "It" : "They"}&rsquo;ll be removed from{" "}
        <span dir="auto" className="text-fg [overflow-wrap:anywhere]">
          {job.guildName}
        </span>{" "}
        for everyone. This can&rsquo;t be undone.
        {job.skipped ? ` ${job.skipped} managed by an integration will stay.` : ""}
      </AlertDialogDescription>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <AlertDialogClose className={dialogButton}>Cancel</AlertDialogClose>
        <HoldToDelete confirm={`Deletes ${what} from ${job.guildName}`} onConfirm={bulk.confirm} className="bg-danger/10" />
      </div>
    </>
  );
}

function Running({ job }: { job: BulkJob }) {
  const cfg = KINDS[job.kind];
  const verb = VERBS[job.action].doing;
  useNow(job.waiting !== null);
  const status = job.stopping
    ? "Stopping after this one…"
    : job.waiting
      ? `${job.waiting.reason === "rate-limit" ? "Discord asked us to wait" : "No answer. Trying again"} · ${fmt(job.waiting.until - Date.now())}`
      : job.current
        ? cfg.quote(job.current)
        : "Starting…";
  return (
    <>
      <Header job={job}>{`${verb} ${cfg.plural}`}</Header>
      <AlertDialogDescription render={<div />} className="mt-3">
        <p className="tabular truncate" title={status}>
          {status}
        </p>
        <p className="mt-0.5 text-xs text-fg-3">You can close this. It keeps going while Emoteger is open.</p>
      </AlertDialogDescription>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Button disabled={job.stopping} onClick={() => bulk.stop()}>
          Stop
        </Button>
        <AlertDialogClose className={dialogButton}>Hide</AlertDialogClose>
      </div>
    </>
  );
}

function Finished({ job }: { job: BulkJob }) {
  const cfg = KINDS[job.kind];
  const { did, infinitive } = VERBS[job.action];
  const done = doneCount(job);
  const left = leftOver(job).length;
  const waiting = left - job.failures.length;
  const plural = (n: number) => `${n} ${n === 1 ? cfg.noun : cfg.plural}`;
  return (
    <>
      <Header job={job}>{done || !left ? `${did} ${plural(done)}` : `Couldn’t ${infinitive} ${cfg.plural}`}</Header>
      <AlertDialogDescription render={<div />} className="mt-3 text-fg-2">
        {job.aborted ? <p className="text-danger">{job.aborted}.</p> : null}
        {waiting ? <p className={job.failures.length ? "mb-2" : ""}>{plural(waiting)} still to go.</p> : null}
        {left ? null : (
          <p>
            {job.action === "delete" ? "Removed from" : "Now in"}{" "}
            <span dir="auto" className="text-fg [overflow-wrap:anywhere]">
              {job.guildName}
            </span>
            .
          </p>
        )}
        {job.failures.length ? (
          <ul aria-label="What didn’t work" className="-my-2 max-h-40 overflow-y-auto [scrollbar-width:thin]">
            {job.failures.map(({ target, reason }) => (
              <li key={target.key} className="border-line py-2 not-first:border-t">
                <span className="block truncate text-fg" title={target.name}>
                  {cfg.quote(target.name)}
                </span>
                <span className="block text-xs text-danger">{reason}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </AlertDialogDescription>
      <div className={`mt-5 grid gap-2 ${left ? "grid-cols-2" : ""}`}>
        <AlertDialogClose className={dialogButton}>{left ? "Leave it" : "Done"}</AlertDialogClose>
        {left ? (
          <Button variant="primary" onClick={() => bulk.retry()}>
            {job.failures.length || job.aborted ? `Try ${left} again` : "Continue"}
          </Button>
        ) : null}
      </div>
    </>
  );
}

const PHASES = { confirm: Confirm, running: Running, done: Finished };

export function BulkDialog() {
  const job = useBulk();
  const Phase = job ? PHASES[job.phase] : null;

  useEffect(
    () =>
      bulk.onFinished((job) => {
        const cfg = KINDS[job.kind];
        const [first] = job.targets;
        toast.success(`${VERBS[job.action].did} ${job.targets.length === 1 ? cfg.quote(first!.name) : `${job.targets.length} ${cfg.plural}`}`);
      }),
    [],
  );

  return (
    <AlertDialog open={Boolean(job?.open)} onOpenChange={(open) => bulk.setOpen(open)}>
      <AlertDialogBackdrop className={backdropClass} />
      <AlertDialogContent className={dialogClass}>
        {job && Phase ? (
          <div key={job.phase} className="phase-in">
            <Phase job={job} />
          </div>
        ) : null}
      </AlertDialogContent>
    </AlertDialog>
  );
}

function Ring({ value, waiting }: { value: number; waiting: boolean }) {
  const r = 6;
  const c = 2 * Math.PI * r;
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden className="shrink-0 -rotate-90">
      <circle cx="8" cy="8" r={r} fill="none" stroke="var(--color-line-strong)" strokeWidth="2" />
      <circle
        cx="8"
        cy="8"
        r={r}
        fill="none"
        stroke={waiting ? "var(--color-fg-3)" : "var(--color-fg)"}
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - value)}
        className="transition-[stroke-dashoffset,stroke] duration-300 ease-[var(--ease-out)] motion-reduce:transition-none"
      />
    </svg>
  );
}

/** A running job with its dialog closed: a row in the sidebar, or just the count in a header. */
export function BulkIndicator({ row = false }: { row?: boolean }) {
  const job = useBulk();
  if (!job || job.open || job.phase !== "running") return null;
  const total = job.targets.length;
  const verb = `${VERBS[job.action].doing} ${KINDS[job.kind].plural}`;
  const status = job.waiting ? "Waiting on Discord" : verb;
  return (
    <Button
      variant="ghost"
      onClick={() => bulk.setOpen(true)}
      aria-label={`${status}, ${job.next} of ${total}`}
      title={status}
      className={`phase-in !h-8 !gap-2 !px-2 ${row ? "w-full !justify-start" : ""}`}
    >
      <Ring value={total ? job.next / total : 0} waiting={job.waiting !== null} />
      {row ? <span className="min-w-0 flex-1 truncate text-left">{status}</span> : null}
      <span className="tabular text-xs text-fg-3">
        {job.next}/{total}
      </span>
    </Button>
  );
}
