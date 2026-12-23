import { NextResponse } from "next/server";
import { emoteImage } from "@/lib/catalog/convert";
import { assertGuildAccess, createEmote, isSnowflake } from "@/lib/discord";
import { errorResponse, rateHeaders, readJson, signedOut } from "@/lib/http";
import { NAME_PATTERN } from "@/lib/names";
import { once, onceKey } from "@/lib/once";
import { isAnimatedPng } from "@/lib/png";
import { getSession } from "@/lib/session";

const MAX_BYTES = 256 * 1024;
/** Animated PNGs are turned into GIFs here, shrunk to fit, so they may start out bigger. */
const MAX_APNG_BYTES = 1024 * 1024;
const DATA_URI = /^data:image\/(png|jpeg|gif|webp|avif);base64,([A-Za-z0-9+/=]+)$/;

export async function POST(request: Request, ctx: RouteContext<"/api/guilds/[guildId]/emojis">) {
  const session = await getSession();
  if (!session) return signedOut();
  const { guildId } = await ctx.params;
  if (!isSnowflake(guildId)) return NextResponse.json({ error: "Unknown server" }, { status: 404 });

  try {
    await assertGuildAccess(session.accessToken, guildId);
    const body = await readJson(request);
    const name = typeof body.name === "string" ? body.name : "";
    const image = typeof body.image === "string" ? body.image : "";
    if (!NAME_PATTERN.test(name)) {
      return NextResponse.json({ error: "Names are 2–32 letters, numbers or underscores" }, { status: 400 });
    }
    const match = DATA_URI.exec(image);
    const bytes = match ? Buffer.from(match[2]!, "base64") : null;
    // Discord shows an animated PNG as a still, so it's sent as a GIF.
    const apng = bytes !== null && isAnimatedPng(bytes);
    if (!bytes || bytes.byteLength > (apng ? MAX_APNG_BYTES : MAX_BYTES)) {
      return NextResponse.json({ error: "Images must be PNG, JPEG, GIF, WebP or AVIF under 256 KB" }, { status: 400 });
    }
    const { emote, rate } = await once(onceKey(request, session.user.id, guildId), async () =>
      createEmote(guildId, name, apng ? await emoteImage(bytes) : image, session.user.username, { retry: false }),
    );
    return NextResponse.json(emote, { status: 201, headers: rateHeaders(rate) });
  } catch (error) {
    return errorResponse(error);
  }
}
