/**
 * NXTGEN Air Conditioning logo, the same SVG lockup the website draws (apps/website
 * src/components/ui/logo.tsx): red ribbon crossed by the blue double arrow. The mark sits on a
 * white tile so it reads the same in light and dark mode.
 */
import { cn } from '@/lib/utils';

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

/** The mark on its tile: sidebar, sign-in screen, loaders. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'grid size-8 shrink-0 place-items-center rounded-[9px] bg-white shadow-[0_1px_2px_rgb(15_23_42/0.12),0_0_0_1px_rgb(15_23_42/0.06)]',
        className,
      )}
      aria-hidden
    >
      <LogoMark className="size-[72%]" />
    </span>
  );
}

/** Full lockup: mark + NXTGEN wordmark + caption. */
export function Logo({
  caption = 'Admin portal',
  size = 'md',
  className,
}: {
  caption?: string;
  size?: 'md' | 'lg';
  className?: string;
}) {
  return (
    <span className={cn('flex min-w-0 items-center gap-2.5', className)}>
      <BrandMark className={size === 'lg' ? 'size-11 rounded-xl' : undefined} />
      <span className="flex min-w-0 flex-col leading-none">
        <span
          className={cn('font-brand tracking-[-0.01em] text-foreground', size === 'lg' ? 'text-[22px]' : 'text-[15px]')}
        >
          <span className="font-extrabold">NXT</span>
          <span className="font-bold text-foreground/75">GEN</span>
        </span>
        <span
          className={cn(
            'mt-[3px] truncate font-semibold tracking-[0.16em] text-muted-foreground uppercase',
            size === 'lg' ? 'text-[10px]' : 'text-[8.5px]',
          )}
        >
          {caption}
        </span>
      </span>
    </span>
  );
}
