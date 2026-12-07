"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/button";
import { Logo } from "@/components/logo";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="enter flex min-h-dvh flex-col justify-center px-6 pb-[12vh] sm:px-10">
      <div className="mx-auto w-full max-w-[340px]">
        <Logo size={36} className="opacity-70 grayscale" />
        <h1 className="display mt-5 text-[18px] font-semibold">Something went wrong</h1>
        <p className="mt-1 text-fg-2">
          The server hit an unexpected error
          {error.digest ? (
            <>
              {" "}
              (<span className="font-mono text-[12px]">{error.digest}</span>)
            </>
          ) : null}
          .
        </p>
        <div className="mt-6 flex items-center gap-2">
          <Button variant="sun" onClick={reset}>
            Try again
          </Button>
          <Button variant="quiet" render={<Link href="/servers" />}>
            Back to servers
          </Button>
        </div>
      </div>
    </main>
  );
}
