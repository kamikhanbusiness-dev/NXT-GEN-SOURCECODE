/**
 * Picks artwork from the website's illustration library (apps/website/public/illustrations), e.g. unDraw
 * illustrations recoloured to the brand. Files are added with `pnpm --filter @nxtgen/website illustrations`.
 */
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Palette, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { EmptyState } from '@/components/common/EmptyState';
import { cn } from '@/lib/utils';

export interface Illustration {
  name: string;
  title: string;
  source: string;
  sourceUrl: string;
  license: string;
}

const base = () => (import.meta.env.VITE_LANDING_URL ?? '').replace(/\/$/, '');
export const illustrationUrl = (name: string) => `${base()}/illustrations/${name}.svg`;

export function useIllustrations() {
  return useQuery({
    queryKey: ['illustrations'],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Illustration[]> => {
      const res = await fetch(`${base()}/illustrations/manifest.json`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`Could not load the illustration library (${res.status})`);
      return ((await res.json()) as { items: Illustration[] }).items;
    },
  });
}

export function IllustrationPickerDialog({
  open,
  onOpenChange,
  current,
  onPick,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  current?: string;
  onPick: (i: Illustration) => void;
}) {
  const q = useIllustrations();
  const [search, setSearch] = React.useState('');
  const [selected, setSelected] = React.useState<string | undefined>(current);
  React.useEffect(() => {
    if (open) {
      setSelected(current);
      setSearch('');
    }
  }, [open, current]);
  const items = (q.data ?? []).filter((i) => `${i.title} ${i.source}`.toLowerCase().includes(search.toLowerCase()));
  const pick = q.data?.find((i) => i.name === selected);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Illustration library"
        description="Brand-coloured artwork for page sections. Free to use commercially, no credit needed."
        className="max-w-3xl"
      >
        <div className="relative max-w-xs">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search illustrations…"
            aria-label="Search illustrations"
            className="pl-8"
          />
        </div>
        <div className="max-h-[55vh] overflow-y-auto pr-1">
          {q.isPending ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="aspect-[4/3] rounded-xl" />
              ))}
            </div>
          ) : q.error ? (
            <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-[13px] text-destructive">
              {(q.error as Error).message}. Is the website running at {base() || 'VITE_LANDING_URL'}?
            </p>
          ) : !q.data?.length ? (
            <EmptyState
              icon={Palette}
              title="The library is empty"
              description="Ask your developer to add illustrations: download SVGs from undraw.co (or Open Doodles, Open Peeps, Humaaans), put them in apps/website/illustrations-inbox/ and run pnpm --filter @nxtgen/website illustrations."
            />
          ) : items.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-muted-foreground">Nothing matches “{search}”.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {items.map((i) => (
                <li key={i.name}>
                  <button
                    type="button"
                    onClick={() => setSelected(i.name)}
                    onDoubleClick={() => {
                      onPick(i);
                      onOpenChange(false);
                    }}
                    aria-pressed={selected === i.name}
                    className={cn(
                      'group relative grid w-full gap-2 rounded-xl border bg-card p-3 text-left transition-shadow hover:ring-2 hover:ring-ring/40',
                      selected === i.name && 'ring-2 ring-primary hover:ring-primary',
                    )}
                  >
                    <span className="grid aspect-[4/3] place-items-center overflow-hidden rounded-lg bg-white p-2">
                      <img src={illustrationUrl(i.name)} alt="" loading="lazy" className="max-h-full max-w-full" />
                    </span>
                    <span className="truncate text-[12.5px] font-medium">{i.title}</span>
                    <span className="-mt-1.5 text-[11px] text-muted-foreground">{i.source}</span>
                    {selected === i.name && (
                      <span className="absolute right-2 top-2 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground shadow">
                        <Check className="size-3" />
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex items-center justify-between gap-3 border-t pt-4">
          <p className="min-w-0 truncate text-[13px] text-muted-foreground">
            {pick ? `${pick.title} · ${pick.license}` : 'No illustration selected'}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              disabled={!pick}
              onClick={() => {
                onPick(pick!);
                onOpenChange(false);
              }}
            >
              Use illustration
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
