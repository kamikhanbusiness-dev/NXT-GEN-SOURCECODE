/**
 * Photo preparation in the browser, before anything is uploaded: phone photos are often 4000 px and
 * 5–12 MB, sideways (EXIF orientation) and a little dull. Everything here runs on a <canvas>, so the
 * original never leaves the device and the upload is a small, web-ready WebP (JPEG where the browser
 * can't encode WebP).
 */

/** Long edge of an uploaded photo. Sharp on a 2× full-width lightbox, ~300–600 KB as WebP. */
export const MAX_EDGE = 2400;
/** The media bucket's per-file limit. */
const MAX_BYTES = 5 * 1024 * 1024;

export interface Adjustments {
  /** 100 = unchanged */
  brightness: number;
  contrast: number;
  saturation: number;
}
export const NO_ADJUSTMENTS: Adjustments = { brightness: 100, contrast: 100, saturation: 100 };
/** Gentle lift that suits most site photos (plant rooms and lofts are often underexposed). */
export const AUTO_ENHANCE: Adjustments = { brightness: 106, contrast: 108, saturation: 112 };

export const cssFilter = (a: Adjustments) =>
  `brightness(${a.brightness}%) contrast(${a.contrast}%) saturate(${a.saturation}%)`;

/** Crop rectangle as fractions (0–1) of the rotated image. */
export interface Crop {
  x: number;
  y: number;
  w: number;
  h: number;
}
export const FULL_CROP: Crop = { x: 0, y: 0, w: 1, h: 1 };

export type Rotation = 0 | 90 | 180 | 270;

/** Whether canvas `filter` works here (Safari before 18 ignores it, so adjustments are hidden there). */
export const canvasFiltersSupported = (() => {
  try {
    const ctx = document.createElement('canvas').getContext('2d');
    return !!ctx && 'filter' in ctx;
  } catch {
    return false;
  }
})();

export class PhotoError extends Error {}

/**
 * Decodes a file or URL, honouring EXIF orientation. URLs must allow CORS (Supabase public buckets do),
 * otherwise the canvas is tainted and can't be exported.
 */
export async function loadImage(source: Blob | string): Promise<ImageBitmap | HTMLImageElement> {
  if (source instanceof Blob) {
    if (/image\/hei[cf]/.test(source.type) || /\.hei[cf]$/i.test((source as File).name ?? '')) {
      // Safari decodes HEIC; Chrome and Firefox don't.
      try {
        return await createImageBitmap(source, { imageOrientation: 'from-image' });
      } catch {
        throw new PhotoError(
          'This is an iPhone HEIC photo, which this browser can’t open. Open the portal in Safari, or set the iPhone camera to “Most Compatible” (JPEG) and try again.',
        );
      }
    }
    try {
      return await createImageBitmap(source, { imageOrientation: 'from-image' });
    } catch {
      // fall through to <img>, which also applies EXIF orientation in current browsers
    }
  }
  const url = typeof source === 'string' ? source : URL.createObjectURL(source);
  try {
    const img = new Image();
    if (typeof source === 'string') img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return img;
  } catch {
    throw new PhotoError('This file could not be opened as a photo. Use a JPG, PNG or WebP image.');
  } finally {
    if (typeof source !== 'string') setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

const sizeOf = (img: ImageBitmap | HTMLImageElement) =>
  img instanceof HTMLImageElement ? { w: img.naturalWidth, h: img.naturalHeight } : { w: img.width, h: img.height };

/** Size of the image once rotated. */
export function rotatedSize(img: ImageBitmap | HTMLImageElement, rotation: Rotation) {
  const { w, h } = sizeOf(img);
  return rotation % 180 === 0 ? { w, h } : { w: h, h: w };
}

/** Draws the rotated image (optionally downscaled) onto a new canvas. Used for the editor preview. */
export function rotatedCanvas(img: ImageBitmap | HTMLImageElement, rotation: Rotation, maxEdge = 1400) {
  const { w, h } = rotatedSize(img, rotation);
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  drawRotated(ctx, img, rotation);
  return canvas;
}

function drawRotated(ctx: CanvasRenderingContext2D, img: ImageBitmap | HTMLImageElement, rotation: Rotation) {
  const { w, h } = sizeOf(img);
  ctx.save();
  if (rotation === 90) ctx.translate(h, 0);
  else if (rotation === 180) ctx.translate(w, h);
  else if (rotation === 270) ctx.translate(0, w);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

export interface PreparedPhoto {
  file: File;
  width: number;
  height: number;
}

/**
 * Applies rotation, crop and adjustments, scales to MAX_EDGE and encodes. Quality steps down until the
 * file fits the bucket limit (rarely needed at 2400 px).
 */
export async function preparePhoto(
  img: ImageBitmap | HTMLImageElement,
  opts: { rotation?: Rotation; crop?: Crop; adjust?: Adjustments; name: string },
): Promise<PreparedPhoto> {
  const rotation = opts.rotation ?? 0;
  const crop = opts.crop ?? FULL_CROP;
  const { w: rw, h: rh } = rotatedSize(img, rotation);

  // 1) rotate at full resolution
  const rotated = document.createElement('canvas');
  rotated.width = rw;
  rotated.height = rh;
  drawRotated(rotated.getContext('2d')!, img, rotation);

  // 2) crop + scale + adjust in one draw
  const sx = Math.round(crop.x * rw);
  const sy = Math.round(crop.y * rh);
  const sw = Math.max(1, Math.round(crop.w * rw));
  const sh = Math.max(1, Math.round(crop.h * rh));
  const scale = Math.min(1, MAX_EDGE / Math.max(sw, sh));
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(sw * scale));
  out.height = Math.max(1, Math.round(sh * scale));
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  if (opts.adjust && canvasFiltersSupported) ctx.filter = cssFilter(opts.adjust);
  ctx.drawImage(rotated, sx, sy, sw, sh, 0, 0, out.width, out.height);
  rotated.width = rotated.height = 0; // free memory early on phones

  // 3) encode: WebP where supported, else JPEG
  const base =
    opts.name
      .replace(/\.[a-z0-9]+$/i, '')
      .replace(/[^\w-]+/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 80) || 'photo';
  for (const quality of [0.86, 0.78, 0.7, 0.6]) {
    let blob = await toBlob(out, 'image/webp', quality);
    if (!blob || blob.type !== 'image/webp') blob = await toBlob(out, 'image/jpeg', quality + 0.04);
    if (!blob) break;
    if (blob.size <= MAX_BYTES) {
      const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
      return { file: new File([blob], `${base}.${ext}`, { type: blob.type }), width: out.width, height: out.height };
    }
  }
  throw new PhotoError(`${opts.name}: could not make this photo small enough to upload.`);
}

/** Largest crop of the given aspect (w/h, in pixels) centred in an image of the given size. */
export function centredCrop(aspect: number | null, img: { w: number; h: number }): Crop {
  if (!aspect) return FULL_CROP;
  const imgAspect = img.w / img.h;
  if (imgAspect > aspect) {
    const w = aspect / imgAspect;
    return { x: (1 - w) / 2, y: 0, w, h: 1 };
  }
  const h = imgAspect / aspect;
  return { x: 0, y: (1 - h) / 2, w: 1, h };
}

/** Suggested alt text from a file name: "IMG_2041" is useless, "daikin-loft-install" is a start. */
export function altFromFileName(name: string): string {
  const base = name
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return /^(img|dsc|pxl|photo|image|whatsapp image)\b|^\d+$/i.test(base) ? '' : base.slice(0, 200);
}
