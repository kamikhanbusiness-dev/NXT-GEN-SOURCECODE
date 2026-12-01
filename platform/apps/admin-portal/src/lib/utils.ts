import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, formatDistanceToNow } from 'date-fns';
import { formatMoney } from '@nxtgen/shared-types';

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const money = (minor: number | null | undefined, currency = 'GBP') =>
  minor === null || minor === undefined ? '—' : formatMoney(minor, currency);
export const toMinor = (major: string | number) => Math.round(Number(major) * 100);
export const toMajor = (minor: number | null | undefined) =>
  minor === null || minor === undefined ? '' : (minor / 100).toFixed(2);

export const dateTime = (d: string | Date | null | undefined) => (d ? format(new Date(d), 'd MMM yyyy, HH:mm') : '—');
export const dateOnly = (d: string | Date | null | undefined) => (d ? format(new Date(d), 'd MMM yyyy') : '—');
export const ago = (d: string | Date | null | undefined) =>
  d ? formatDistanceToNow(new Date(d), { addSuffix: true }) : '—';

export const titleCase = (s: string) => s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
