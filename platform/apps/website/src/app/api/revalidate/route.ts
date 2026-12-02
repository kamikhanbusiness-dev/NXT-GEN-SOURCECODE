import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";

/**
 * Called by the NXTGEN platform when content changes (LANDING_REVALIDATE_WEBHOOK), so admin edits
 * appear immediately instead of after the cache lifetime. Protected by a shared secret.
 */
export async function POST(request: Request) {
  const secret = process.env.NXTGEN_REVALIDATE_SECRET ?? "";
  const given = request.headers.get("x-revalidate-secret") ?? "";
  const ok = secret.length >= 16 && given.length === secret.length && timingSafeEqual(Buffer.from(given), Buffer.from(secret));
  if (!ok) return Response.json({ error: "unauthorized" }, { status: 401 });
  revalidateTag("nxtgen", { expire: 0 });
  return Response.json({ revalidated: true, at: new Date().toISOString() });
}
