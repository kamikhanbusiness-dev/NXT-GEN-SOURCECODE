import { raw } from '@/components/resource/ResourcePage';
import { ApiError } from '@/lib/api';

export interface MediaItem {
  id: string;
  path: string;
  url: string;
  fileName: string;
  mime: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  alt: string;
  createdAt: string;
  version: number;
}

export interface MediaPage {
  items: MediaItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export const MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml', 'image/avif'] as const;
export const MAX_MEDIA_BYTES = 5 * 1024 * 1024;

export const listMedia = (q: { page?: number; pageSize?: number; q?: string }) =>
  raw('GET', '/admin/v1/media', undefined, { page: 1, pageSize: 48, ...q }) as Promise<MediaPage>;

export const updateAlt = (m: MediaItem, alt: string) =>
  raw('PATCH', `/admin/v1/media/${m.id}`, { version: m.version, alt }) as Promise<MediaItem>;

export const deleteMedia = (m: MediaItem) => raw('DELETE', `/admin/v1/media/${m.id}`);

const altFromName = (name: string) =>
  name
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);

function dimensions(file: File): Promise<{ width?: number; height?: number }> {
  if (file.type === 'image/svg+xml') return Promise.resolve({});
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth || undefined, height: img.naturalHeight || undefined });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      resolve({});
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

/** Problems that stop a file before any request is made. */
export function checkFile(file: File): string | null {
  if (!(MEDIA_TYPES as readonly string[]).includes(file.type)) return `${file.name}: use JPG, PNG, WebP, AVIF or SVG`;
  if (file.size > MAX_MEDIA_BYTES) return `${file.name}: larger than 5 MB. Export it smaller (2000 px wide is plenty).`;
  return null;
}

/** 1) signed upload ticket → 2) PUT the bytes to storage → 3) register in the library. */
export async function uploadMedia(file: File): Promise<MediaItem> {
  const problem = checkFile(file);
  if (problem) throw new ApiError(400, 'VALIDATION_FAILED', problem);
  const ticket = (await raw('POST', '/admin/v1/media/uploads', {
    mime: file.type,
    fileName: file.name,
    size: file.size,
  })) as {
    path: string;
    uploadUrl: string;
  };
  const put = await fetch(ticket.uploadUrl, {
    method: 'PUT',
    body: file,
    headers: { 'content-type': file.type, 'x-upsert': 'false' },
  });
  if (!put.ok) throw new ApiError(put.status, 'INTERNAL', `Upload of ${file.name} failed (${put.status}). Try again.`);
  const { width, height } = await dimensions(file);
  return (await raw('POST', '/admin/v1/media', {
    mime: file.type,
    path: ticket.path,
    fileName: file.name.slice(0, 200),
    sizeBytes: file.size,
    width,
    height,
    alt: altFromName(file.name),
  })) as MediaItem;
}

export const formatBytes = (n: number) =>
  n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;
