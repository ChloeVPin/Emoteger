"use client";

import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from "@ui-sdk/react/segmented-control";

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <SegmentedControl
      aria-label={label}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onChange(next as T);
      }}
      className="relative isolate inline-flex shrink-0 rounded-md bg-raised p-0.5"
    >
      <SegmentedControlIndicator className="pointer-events-none absolute top-(--segmented-control-indicator-top) left-(--segmented-control-indicator-left) z-0 h-(--segmented-control-indicator-height) w-(--segmented-control-indicator-width) rounded-concentric bg-bg shadow-(--shadow-seg) transition-[left,top,width,height] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none" />
      {options.map((o) => (
        <SegmentedControlItem
          key={o.value}
          value={o.value}
          className="relative z-10 flex h-6 items-center rounded-concentric px-2 text-sm font-medium whitespace-nowrap text-fg-2 outline-offset-0 data-checked:text-fg [@media(hover:hover)]:hover:text-fg"
        >
          {o.label}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}
