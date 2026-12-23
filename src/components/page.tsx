/*
  The frame every page inside a server shares, and its loading skeleton too, so the swap to real
  content never shifts anything.
*/

/** Title and controls. On a phone the controls may take a second row; give the search `headerSearch`. */
export function PageHeader({
  icon,
  title,
  count,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  count?: number;
  children?: React.ReactNode;
}) {
  return (
    <div className="sticky top-(--appbar-h) z-20 flex shrink-0 items-center gap-1.5 border-b border-line bg-bg px-3 py-2 lg:static lg:pr-2 lg:pl-4">
      <div className="flex min-w-0 items-center gap-2 pr-1 max-sm:sr-only">
        <span aria-hidden className="shrink-0 text-fg-3">
          {icon}
        </span>
        <h1 className="text-sm font-semibold">{title}</h1>
        {count !== undefined ? <span className="tabular text-xs text-fg-3">{count}</span> : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 sm:flex-nowrap lg:justify-end">{children}</div>
    </div>
  );
}

export const headerSearch = "order-last basis-full sm:order-none sm:max-w-56 sm:flex-1 sm:basis-auto lg:w-52 lg:flex-none";

/** What scrolls, and on desktop the side panel beside it. */
export function PageBody({
  label,
  side,
  sideLabel,
  desktop,
  children,
}: {
  label: string;
  side: React.ReactNode;
  sideLabel: string;
  /** Whether the side panel is on screen, so agents don't read one that isn't. */
  desktop: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex-1 lg:grid lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_300px]">
      <section aria-label={label} className="emote-scroll min-w-0 px-2 pt-3 pb-28 sm:px-3 lg:overflow-y-auto lg:pb-10">
        {children}
      </section>
      <aside
        aria-label={sideLabel}
        data-agent-hidden={desktop ? undefined : ""}
        className="hidden min-h-0 flex-col border-l border-line lg:flex"
      >
        {side}
      </aside>
    </div>
  );
}

/** Columns for a grid of emotes, or of stickers, which are bigger. */
export const tileColumns = (large: boolean) =>
  `grid gap-1 ${
    large
      ? "grid-cols-[repeat(auto-fill,minmax(104px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(128px,1fr))]"
      : "grid-cols-[repeat(auto-fill,minmax(80px,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(92px,1fr))]"
  }`;
