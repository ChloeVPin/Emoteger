/** The small centered dialogs: confirming a delete, following a job, the 18+ question. */
export const backdropClass =
  "fixed inset-0 z-50 m-0 border-0 bg-black/40 p-0 transition-opacity duration-150 " +
  "data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none";

export const dialogClass =
  "fixed inset-x-0 top-[round(down,calc(50dvh-120px),1px)] bottom-auto z-50 mx-auto my-0 h-fit w-[380px] max-w-[calc(100vw-2rem)] " +
  "rounded-xl border-0 bg-overlay p-4 text-sm shadow-(--shadow-float) outline-none transition-[scale,opacity] duration-150 ease-[var(--ease-out)] " +
  "data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.96] data-starting-style:opacity-0 motion-reduce:transition-none";

export const dialogButton =
  "pressable h-8 rounded-md bg-raised text-sm font-medium text-fg [@media(hover:hover)]:hover:bg-raised-hover";
