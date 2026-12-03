/** shadcn/ui Kbd: keyboard hint chips. */
import { cn } from '@/lib/utils';

export const Kbd = ({ className, ...p }: React.HTMLAttributes<HTMLElement>) => (
  <kbd
    className={cn(
      'pointer-events-none inline-flex h-[18px] min-w-[18px] items-center justify-center gap-0.5 rounded-[5px] border border-b-2 bg-card px-1 font-sans text-[10.5px] font-medium text-muted-foreground select-none',
      className,
    )}
    {...p}
  />
);
