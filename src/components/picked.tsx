"use client";

import { Button } from "./button";

export type Picked = { key: string; name: string; src: string | null };
export type PickAction = { label: string; run: () => void };

/** The side panel's list of what's selected. Press one to take it out again. */
export function PickedList({ items, onRemove, action }: { items: Picked[]; onRemove: (key: string) => void; action: PickAction }) {
  return (
    <div>
      <div className="flex h-6 items-center justify-between">
        <span role="status" className="tabular font-medium">
          {items.length} selected
        </span>
        <Button variant="ghost" onClick={action.run} className="-mr-2 !h-6 !px-2">
          {action.label}
        </Button>
      </div>
      <ul className="mt-2 grid grid-cols-6 gap-1">
        {items.map((item) => (
          <li key={item.key}>
            <Button
              variant="ghost"
              aria-label={`Remove ${item.name} from the selection`}
              title={item.name}
              onClick={() => onRemove(item.key)}
              className="aspect-square !h-auto w-full !p-0"
            >
              {item.src ? (
                <img src={item.src} alt="" loading="lazy" draggable={false} className="h-7 w-auto max-w-[80%] object-contain" />
              ) : (
                <span className="truncate text-xs">{item.name}</span>
              )}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The same thing on a phone, where there's no side panel: a count and what to do with it. */
export function SelectionBar({ count, note, action, children }: { count: number; note?: string | null; action: PickAction; children: React.ReactNode }) {
  return (
    <div className="phase-in fixed inset-x-3 bottom-3 z-40 flex items-center gap-1 rounded-lg bg-overlay p-2 pl-3.5 shadow-(--shadow-float) [margin-bottom:env(safe-area-inset-bottom)] lg:hidden">
      <span role="status" className="tabular min-w-0 flex-1 truncate">
        <span className="font-medium">{count} selected</span>
        {note ? <span className="block truncate text-xs text-danger">{note}</span> : null}
      </span>
      <Button variant="ghost" onClick={action.run} className="!px-2.5">
        {action.label}
      </Button>
      {children}
    </div>
  );
}
