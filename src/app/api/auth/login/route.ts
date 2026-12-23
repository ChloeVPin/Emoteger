import { NextResponse } from "next/server";
import { authorizeUrl } from "@/lib/discord";
import { setupProblems } from "@/lib/env";
import { appOrigin } from "@/lib/http";
import { STATE_COOKIE } from "@/lib/session";

export async function GET(request: Request) {
  // The sign-in page lists what's missing. Not appOrigin: APP_URL may be the broken value.
  if (setupProblems().length) return NextResponse.redirect(new URL("/", request.url));
  const state = crypto.randomUUID();
  const response = NextResponse.redirect(authorizeUrl(`${appOrigin(request)}/api/auth/callback`, state));
  response.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return response;
}
