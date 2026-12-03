/** shadcn/ui Spinner: a lucide loader that inherits the surrounding text size and colour. */
import { LoaderCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Spinner({ className, ...p }: React.ComponentProps<'svg'>) {
  return <LoaderCircle role="status" aria-label="Loading" className={cn('size-4 animate-spin', className)} {...p} />;
}
