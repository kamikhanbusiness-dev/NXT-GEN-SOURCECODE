import Image, { type ImageProps } from "next/image";

const mediaHost = process.env.NEXT_PUBLIC_MEDIA_URL ? new URL(process.env.NEXT_PUBLIC_MEDIA_URL).host : null;

/**
 * Image uploaded in the admin portal. Served through next/image (resized, WebP/AVIF, lazy by default, space
 * reserved so the layout doesn't shift). URLs outside Supabase Storage (NEXT_PUBLIC_MEDIA_URL, the only host
 * allowed in next.config) are passed through unoptimised instead of failing.
 */
export function CmsImage({ src, alt, ...props }: Omit<ImageProps, "src"> & { src: string }) {
  let optimisable = false;
  try {
    optimisable = !!mediaHost && new URL(src).host === mediaHost;
  } catch {
    optimisable = false;
  }
  return <Image src={src} alt={alt} unoptimized={!optimisable} {...props} />;
}
