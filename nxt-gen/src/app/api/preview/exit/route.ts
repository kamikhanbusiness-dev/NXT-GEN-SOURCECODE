import { cookies, draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { PREVIEW_COOKIE } from "@/lib/cms/preview";

/** Leaves preview mode and returns to the published page the editor was on. */
export async function GET(request: Request) {
  (await draftMode()).disable();
  (await cookies()).delete(PREVIEW_COOKIE);
  const back = request.headers.get("referer");
  let path = "/";
  try {
    if (back) {
      const u = new URL(back);
      if (u.origin === new URL(request.url).origin) path = u.pathname;
    }
  } catch {}
  redirect(path);
}
