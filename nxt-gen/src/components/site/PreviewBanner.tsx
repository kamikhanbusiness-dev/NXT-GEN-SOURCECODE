import { draftMode } from "next/headers";

/** Shown only while an editor is viewing a draft through a signed preview link. */
export async function PreviewBanner() {
  const { isEnabled } = await draftMode();
  if (!isEnabled) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-0 z-[60] flex flex-wrap items-center justify-center gap-3 bg-amber-400 px-4 py-2.5 text-sm font-semibold text-navy-950 shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.4)]"
    >
      <span>Preview — you are viewing unpublished changes. Visitors still see the published version.</span>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a route handler, needs a full navigation (and must never be prefetched) */}
      <a href="/api/preview/exit" className="rounded-full bg-navy-950 px-4 py-1.5 text-white hover:bg-navy-900">
        Exit preview
      </a>
    </div>
  );
}
