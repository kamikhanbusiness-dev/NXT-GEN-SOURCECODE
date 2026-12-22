import "server-only";
import { cookies, draftMode } from "next/headers";
import { PREVIEW_COOKIE } from "./preview-cookie";

export { PREVIEW_COOKIE };
export type PreviewTarget = { kind: "page" | "post"; slug: string; token: string };

/**
 * When the visitor opened a signed preview link (/api/preview), returns the token for this exact page;
 * otherwise null and the published content is shown. Reading cookies makes the route dynamic only
 * while draft mode is on: normal visitors keep the static, cached page.
 */
export async function previewTokenFor(kind: PreviewTarget["kind"], slug: string): Promise<string | null> {
  const { isEnabled } = await draftMode();
  if (!isEnabled) return null;
  const raw = (await cookies()).get(PREVIEW_COOKIE)?.value;
  if (!raw) return null;
  try {
    const t = JSON.parse(raw) as PreviewTarget;
    return t.kind === kind && t.slug === slug ? t.token : null;
  } catch {
    return null;
  }
}
