/** shadcn/ui Avatar on Radix: image with initials fallback. */
import * as React from 'react';
import { Avatar as AV } from 'radix-ui';
import { cn } from '@/lib/utils';

export const Avatar = ({ className, ...p }: React.ComponentProps<typeof AV.Root>) => (
  <AV.Root className={cn('relative flex size-7 shrink-0 overflow-hidden rounded-full', className)} {...p} />
);

export const AvatarImage = ({ className, ...p }: React.ComponentProps<typeof AV.Image>) => (
  <AV.Image className={cn('aspect-square size-full object-cover', className)} {...p} />
);

export const AvatarFallback = ({ className, ...p }: React.ComponentProps<typeof AV.Fallback>) => (
  <AV.Fallback
    className={cn(
      'grid size-full place-items-center bg-gradient-to-br from-primary to-[color-mix(in_oklab,var(--primary)_55%,black)] text-[10.5px] font-semibold text-white',
      className,
    )}
    {...p}
  />
);
