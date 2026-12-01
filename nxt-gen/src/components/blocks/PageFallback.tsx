/** Shown only for a URL not prerendered yet, while its content streams in (same response, same HTML document). */
export function PageFallback() {
  return (
    <div className="pt-header min-h-[70vh] bg-[#f7f8fa]" aria-busy="true">
      <div className="mx-auto max-w-6xl animate-pulse px-4 sm:px-6">
        <div className="h-14 w-2/3 rounded-xl bg-black/5" />
        <div className="mt-6 h-5 w-1/2 rounded bg-black/5" />
        <div className="mt-3 h-5 w-2/5 rounded bg-black/5" />
      </div>
    </div>
  );
}
