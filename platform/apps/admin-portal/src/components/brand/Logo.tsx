/**
 * NXTGEN brand marks for the admin portal.
 * Same mark as the website (apps/website/src/components/ui/logo.tsx and its icon.svg favicon).
 * BrandMark (favicon, session loader, collapsed sidebar) puts LogoMark on a white tile.
 */
import { cn } from '@/lib/utils';

/** Website ribbon lockup (red ribbon + blue double arrow). */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path d="M8 40 L22 26" stroke="#c8202b" strokeWidth="8" strokeLinecap="square" />
      <path d="M26 22 L36 12" stroke="#c8202b" strokeWidth="8" strokeLinecap="square" />
      <path d="M33 6 L43 6 L43 16 Z" fill="#c8202b" />
      <path d="M13 13 L35 35" stroke="#fff" strokeWidth="12" />
      <path d="M13 13 L35 35" stroke="#1a9ad6" strokeWidth="7" />
      <path d="M6 6 L19 8 L8 19 Z" fill="#1a9ad6" />
      <path d="M42 42 L29 40 L40 29 Z" fill="#1a9ad6" />
    </svg>
  );
}

/** Favicon / loader mark: the website's NXTGEN mark (red ribbon + blue double arrow) on a white tile. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-grid size-8 shrink-0 place-items-center overflow-hidden rounded-[9px] bg-white shadow-[0_0_0_1px_rgb(15_23_42/0.08)]',
        className,
      )}
      aria-hidden
    >
      <LogoMark className="size-[86%]" />
    </span>
  );
}

/** Full lockup: mark + NXTGEN wordmark + caption. */
export function Logo({
  caption = 'Admin portal',
  size = 'md',
  className,
  tone = 'light',
}: {
  caption?: string;
  size?: 'md' | 'lg';
  className?: string;
  /** Use on dark brand panels so the wordmark stays readable. */
  tone?: 'light' | 'dark';
}) {
  const dark = tone === 'dark';
  return (
    <span className={cn('flex min-w-0 items-center gap-2.5', className)}>
      <BrandMark className={size === 'lg' ? 'size-11 rounded-xl' : undefined} />
      <span className="flex min-w-0 flex-col leading-none">
        <span
          className={cn(
            'font-brand tracking-[-0.01em]',
            dark ? 'text-white' : 'text-foreground',
            size === 'lg' ? 'text-[22px]' : 'text-[15px]',
          )}
        >
          <span className="font-extrabold">NXT</span>
          <span className={cn('font-bold', dark ? 'text-white/75' : 'text-foreground/75')}>GEN</span>
        </span>
        <span
          className={cn(
            'mt-[3px] truncate font-semibold tracking-[0.16em] uppercase',
            dark ? 'text-white/55' : 'text-muted-foreground',
            size === 'lg' ? 'text-[10px]' : 'text-[8.5px]',
          )}
        >
          {caption}
        </span>
      </span>
    </span>
  );
}
