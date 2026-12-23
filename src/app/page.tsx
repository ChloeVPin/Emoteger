import { redirect } from "next/navigation";
import { Button } from "@/components/button";
import { DiscordIcon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { setupProblems } from "@/lib/env";
import { getSession } from "@/lib/session";

const GUIDE = "https://github.com/ChloeVPin/Emoteger/blob/main/docs/discord-setup.md";

const ERRORS: Record<string, string> = {
  access_denied: "Sign in was cancelled.",
  state: "That sign-in link expired. Try again.",
  exchange: "Discord didn’t accept the sign-in. Try again.",
  expired: "Your session ended. Sign in again.",
  "no-answer": "Discord didn’t answer. Try again in a moment.",
  client: "Discord doesn’t recognize this app. Check CLIENT_ID and CLIENT_SECRET in .env, then restart Emoteger.",
  redirect: "Discord doesn’t know this address. Add it under OAuth2 → Redirects in the Developer Portal, and check APP_URL in .env.",
};

export default async function SignIn({ searchParams }: PageProps<"/">) {
  // Read before anything else: this makes the page render per request, so it sees .env as it is now.
  const { error } = await searchParams;
  const missing = setupProblems();
  if (!missing.length && (await getSession())) redirect("/servers");
  const message = typeof error === "string" ? (ERRORS[error] ?? ERRORS.exchange) : null;

  return (
    <main className="enter flex min-h-dvh flex-col justify-center px-6 pb-[12vh] sm:px-10">
      <div className="mx-auto w-full max-w-[340px]">
        <Logo size={48} priority />
        <h1 className="display mt-6 text-lg font-semibold">Emoteger</h1>
        <p className="mt-1 text-md text-fg-2">Manage your server&rsquo;s emotes.</p>
        {missing.length ? (
          <div role="alert" className="mt-8">
            <h2 className="font-semibold">Setup isn&rsquo;t finished</h2>
            <ul className="mt-2 border-t border-line">
              {missing.map((problem) => (
                <li key={problem} className="border-b border-line py-2">
                  {problem}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-fg-2">
              Fix this in .env, then restart Emoteger. The{" "}
              <a href={GUIDE} className="text-fg underline underline-offset-2">
                setup guide
              </a>{" "}
              shows where each value comes from.
            </p>
          </div>
        ) : (
          <Button variant="primary" size="lg" render={<a href="/api/auth/login" />} className="mt-8 w-full">
            <DiscordIcon size={17} />
            Continue with Discord
          </Button>
        )}
        {message && !missing.length ? (
          <p role="alert" className="mt-4 text-fg-2">
            {message}
          </p>
        ) : null}
      </div>
    </main>
  );
}
