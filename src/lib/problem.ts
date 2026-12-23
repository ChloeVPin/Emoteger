/*
  Reasons the error page can explain. In production the browser only gets a server error's
  digest, never its message, so the reason travels as the digest.
*/
const PREFIX = "emoteger:";

export type ProblemKind = "missing" | "bot-token" | "no-answer" | "rate-limit";

export const problemDigest = (kind: ProblemKind, detail = "") => `${PREFIX}${kind}:${detail}`;

export function readProblem(digest: string | undefined): { title: string; text: string } | null {
  if (!digest?.startsWith(PREFIX)) return null;
  const [kind, detail = ""] = digest.slice(PREFIX.length).split(":");
  switch (kind as ProblemKind) {
    case "missing":
      return { title: `${detail} isn’t set`, text: "Add it to .env, then restart Emoteger." };
    case "bot-token":
      return { title: "Discord rejected the bot token", text: "Check BOT_TOKEN in .env, then restart Emoteger." };
    case "no-answer":
      return { title: "Discord didn’t answer", text: "It may be down for a moment. Nothing in your server has changed." };
    case "rate-limit":
      return { title: "Discord asked us to wait", text: `Try again in ${detail} ${detail === "1" ? "second" : "seconds"}.` };
    default:
      return null;
  }
}
