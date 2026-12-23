"use client";

import { toast } from "@ui-sdk/react/toast";
import { useEffect, useRef, useState } from "react";
import { CheckIcon } from "../icons";

export function useFlash() {
  const [done, setDone] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const flash = () => {
    setDone(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setDone(false), 1400);
  };
  return [done, flash] as const;
}

export function SwapIcon({ done, icon }: { done: boolean; icon: React.ReactNode }) {
  return (
    <span className="grid size-4 shrink-0 place-items-center *:col-start-1 *:row-start-1 *:transition-[opacity,scale] *:duration-150 motion-reduce:*:transition-none">
      <span className={done ? "scale-50 opacity-0" : ""}>{icon}</span>
      <span className={`text-fg ${done ? "" : "scale-50 opacity-0"}`}>
        <CheckIcon />
      </span>
    </span>
  );
}

export async function copyText(text: string, flash: () => void) {
  try {
    await navigator.clipboard.writeText(text);
    flash();
  } catch {
    toast.error("Couldn't copy");
  }
}
