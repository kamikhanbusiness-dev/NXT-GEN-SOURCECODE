import { ImageResponse } from "next/og";
import { getSite } from "@/lib/cms/queries";

export const alt = "NXTGEN Air Conditioning";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Default social share card (used when a page has no Open Graph image of its own). */
export default async function OpengraphImage() {
  const site = await getSite();
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "linear-gradient(135deg, #0b1d36 0%, #13305a 60%, #4aa1d8 100%)",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 44, fontWeight: 800, letterSpacing: -1 }}>{site.shortName || site.name}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 68, fontWeight: 800, lineHeight: 1.05, maxWidth: 980 }}>{site.tagline || site.name}</div>
          <div style={{ display: "flex", gap: 32, fontSize: 32, color: "#cfe9f7" }}>
            <span>{site.phone}</span>
            {site.rating && (
              <span>
                Rated {site.rating.value}/5 · {site.rating.count} {site.rating.source} reviews
              </span>
            )}
          </div>
        </div>
        <div style={{ display: "flex", height: 12, width: 240, borderRadius: 6, background: "#c8363a" }} />
      </div>
    ),
    size,
  );
}
