import { cookies, draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { api, apiConfigured } from "@/lib/cms/source";
import { PREVIEW_COOKIE, type PreviewTarget } from "@/lib/cms/preview";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Entry point for "Preview" links from the admin portal:
 *   /api/preview?kind=page|post&slug=…&token=…
 * The token is signed by the API for one page/post and expires; it is verified by fetching the draft
 * before draft mode is switched on, so a forged or expired link never enables preview.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const kind = url.searchParams.get("kind");
  const slug = url.searchParams.get("slug") ?? "";
  const token = url.searchParams.get("token") ?? "";

  if ((kind !== "page" && kind !== "post") || !SLUG.test(slug) || !token || token.length > 1024) {
    return Response.json({ error: "Invalid preview link" }, { status: 400 });
  }
  if (!apiConfigured()) return Response.json({ error: "Preview needs NXTGEN_API_URL" }, { status: 503 });

  let path: string;
  try {
    if (kind === "page") path = (await api().previewPage(slug, token)).path;
    else path = `/blog/${(await api().previewPost(slug, token)).slug}`;
  } catch (e) {
    const status = (e as { status?: number }).status;
    return Response.json(
      { error: status === 401 || status === 403 ? "This preview link has expired. Open a new one from the admin portal." : "Draft not found" },
      { status: status === 404 ? 404 : 401 },
    );
  }

  (await draftMode()).enable();
  const target: PreviewTarget = { kind, slug, token };
  (await cookies()).set(PREVIEW_COOKIE, JSON.stringify(target), {
    httpOnly: true,
    sameSite: "lax", // the link is a top-level navigation from the admin portal
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60,
  });
  redirect(path);
}
