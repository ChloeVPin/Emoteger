import { Button as SdkButton } from "@ui-sdk/react/button";
import type { ComponentProps } from "react";

type Variant = "primary" | "quiet" | "ghost" | "danger";
type Size = "md" | "lg";

const base =
  "pressable inline-flex items-center justify-center gap-1.5 text-sm font-medium whitespace-nowrap " +
  "disabled:pointer-events-none data-disabled:pointer-events-none data-pending:opacity-65";

const faded = "disabled:opacity-50 data-disabled:opacity-50";

const variants: Record<Variant, string> = {
  // The one coloured control. Without anything to do it goes back to gray instead of pale yellow.
  primary:
    "bg-accent text-fg [@media(hover:hover)]:hover:bg-accent-hover " +
    "disabled:bg-raised disabled:text-fg-3 data-disabled:bg-raised data-disabled:text-fg-3",
  quiet: `bg-raised text-fg [@media(hover:hover)]:hover:bg-raised-hover ${faded}`,
  ghost: `text-fg-2 [@media(hover:hover)]:hover:bg-hover [@media(hover:hover)]:hover:text-fg ${faded}`,
  danger: `text-danger [@media(hover:hover)]:hover:bg-danger/[0.08] ${faded}`,
};

const sizes: Record<Size, string> = {
  md: "h-8 rounded-md px-3",
  lg: "h-10 rounded-md px-4",
};

export function Button({
  variant = "quiet",
  size = "md",
  className = "",
  ...props
}: Omit<ComponentProps<typeof SdkButton>, "className"> & { variant?: Variant; size?: Size; className?: string }) {
  return <SdkButton className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...props} />;
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd aria-hidden="true" className="inline-flex h-5 min-w-5 items-center justify-center rounded-concentric px-1 font-sans text-xs font-medium text-fg-3 shadow-[inset_0_0_0_1px_var(--color-line-strong)]">
      {children}
    </kbd>
  );
}
