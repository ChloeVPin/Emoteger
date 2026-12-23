"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/button";
import { Logo } from "@/components/logo";
import { readProblem } from "@/lib/problem";

export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const problem = readProblem(error.digest);

  return (
    <main className="enter flex min-h-dvh flex-col justify-center px-6 pb-[12vh] sm:px-10">
      <div className="mx-auto w-full max-w-[340px]">
        <Logo size={36} className="opacity-70 grayscale" />
        <h1 className="display mt-5 text-lg font-semibold">{problem?.title ?? "Something went wrong"}</h1>
        <p className="mt-1 text-fg-2">
          {problem?.text ?? (
            <>
              Emoteger hit an error it didn&rsquo;t expect. Its log has the details
              {error.digest ? <> under {error.digest}</> : null}.
            </>
          )}
        </p>
        <div className="mt-6 flex items-center gap-2">
          <Button variant="primary" onClick={() => retry()}>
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
