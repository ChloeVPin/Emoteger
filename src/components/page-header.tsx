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
    <div className="sticky top-(--appbar-h) z-20 flex h-11 shrink-0 items-center gap-1.5 border-b border-line bg-bg px-3 lg:static lg:pr-2 lg:pl-4">
      <div className="hidden min-w-0 items-center gap-2 pr-1 sm:flex">
        <span aria-hidden className="shrink-0 text-fg-3">
          {icon}
        </span>
        <h1 className="text-[13px] font-semibold">{title}</h1>
        {count !== undefined ? <span className="tabular text-[12px] text-fg-3">{count}</span> : null}
      </div>
      <div className="flex min-w-0 flex-1 items-center gap-1.5 lg:justify-end">{children}</div>
    </div>
  );
}

export const headerButton =
  "pressable inline-flex h-7 shrink-0 items-center justify-center gap-1.5 rounded-[7px] px-2 text-[13px] font-medium text-fg-2 " +
  "data-open:bg-hover data-open:text-fg " +
  "[@media(hover:hover)]:hover:bg-hover [@media(hover:hover)]:hover:text-fg";
