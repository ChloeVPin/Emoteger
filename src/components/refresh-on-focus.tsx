"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Picks up servers the bot was just added to in another tab. Only refreshes after a
 * real absence: alt-tabbing away and back shouldn't throw away the current view.
 */
export function RefreshOnFocus({ minHiddenMs = 30_000 }: { minHiddenMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        return;
      }
      if (hiddenAt && Date.now() - hiddenAt >= minHiddenMs) router.refresh();
      hiddenAt = 0;
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [router, minHiddenMs]);
  return null;
}
