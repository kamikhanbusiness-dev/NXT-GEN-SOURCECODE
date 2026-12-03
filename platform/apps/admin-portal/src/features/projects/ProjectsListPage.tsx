/** Our work: every project as a photo card, with search, a visibility filter and drag-to-reorder. */
import * as React from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { ArrowDownUp, Camera, Check, ExternalLink, ImageOff, MapPin, Plus, Search, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { SortableList } from '@/components/cms/SortableList';
import { toastError } from '@/lib/toast-error';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { useProjects, useReorderProjects, type Project } from './api';

const SITE = import.meta.env.VITE_LANDING_URL as string | undefined;
const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'live', label: 'Published' },
  { key: 'hidden', label: 'Hidden' },
] as const;

export function ProjectsListPage() {
  const { can } = useAuth();
  const canEdit = can('editor');
  const [search, setSearch] = React.useState('');
  const [filter, setFilter] = React.useState<(typeof FILTERS)[number]['key']>('all');
  const [ordering, setOrdering] = React.useState<Project[] | null>(null);
  const reorder = useReorderProjects();
  const q = useProjects({
    q: search.trim() || undefined,
    isPublished: filter === 'all' ? undefined : filter === 'live',
  });
  const items = q.data?.items ?? [];
  // Reordering always works on the full list, whatever the search or filter.
  const everything = useProjects({});

  async function saveOrder() {
    if (!ordering) return;
    try {
      await reorder.mutateAsync(ordering.map((p) => p.id));
      toast.success('Order saved');
      setOrdering(null);
    } catch (e) {
      toastError(e);
    }
  }

  return (
    <>
      <PageHeader
        title="Our work"
        description="Photos of finished jobs. Published projects appear on the website’s Our Work page; featured ones also show on the home page."
        actions={
          <>
            {SITE && (
              <Button asChild variant="outline">
                <a href={`${SITE}/our-work`} target="_blank" rel="noreferrer">
                  <ExternalLink /> View on website
                </a>
              </Button>
            )}
            {canEdit && !ordering && (everything.data?.items.length ?? 0) > 1 && (
              <Button variant="outline" onClick={() => setOrdering(everything.data?.items ?? [])}>
                <ArrowDownUp /> Reorder
              </Button>
            )}
            {canEdit && (
              <Button asChild>
                <Link to="/our-work/new">
                  <Plus /> New project
                </Link>
              </Button>
            )}
          </>
        }
      />

      {ordering ? (
        <Card className="p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12.5px] text-muted-foreground">Drag projects into the order the website shows them.</p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setOrdering(null)} disabled={reorder.isPending}>
                Cancel
              </Button>
              <Button onClick={saveOrder} disabled={reorder.isPending}>
                <Check /> Save order
              </Button>
            </div>
          </div>
          <SortableList
            compact
            canRemove={false}
            items={ordering}
            onChange={setOrdering}
            itemLabel={(p) => p.title}
            render={(p) => (
              <div className="flex items-center gap-3">
                <Thumb project={p} className="h-10 w-14 rounded-md" />
                <span className="truncate text-[13px] font-medium">{p.title}</span>
                {!p.isPublished && <Badge>Hidden</Badge>}
              </div>
            )}
          />
        </Card>
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, town, category…"
                className="pl-8"
                aria-label="Search projects"
              />
            </div>
            <div className="flex gap-1 rounded-lg border bg-card p-0.5" role="group" aria-label="Show">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={filter === f.key}
                  onClick={() => setFilter(f.key)}
                  className={cn(
                    'rounded-md px-3 py-1 text-[12.5px] font-medium transition-colors',
                    filter === f.key ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent',
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {q.error ? (
            <Card>
              <ErrorState error={q.error} onRetry={() => q.refetch()} />
            </Card>
          ) : q.isPending ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="aspect-[4/3.6] rounded-xl" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <Card>
              <EmptyState
                icon={Camera}
                title={search || filter !== 'all' ? 'No projects match' : 'Show off your work'}
                description={
                  search || filter !== 'all'
                    ? 'Try a different search or filter.'
                    : 'Add your first project: a few photos of a finished install, the town and what you fitted.'
                }
                action={
                  canEdit &&
                  !search &&
                  filter === 'all' && (
                    <Button asChild>
                      <Link to="/our-work/new">
                        <Plus /> New project
                      </Link>
                    </Button>
                  )
                }
              />
            </Card>
          ) : (
            <ul className={cn('grid gap-4 sm:grid-cols-2 xl:grid-cols-3', q.isFetching && 'opacity-70')}>
              {items.map((p) => (
                <li key={p.id}>
                  <Link
                    to={`/our-work/${p.id}`}
                    className="group block overflow-hidden rounded-xl border bg-card shadow-card transition-shadow hover:shadow-raised focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:outline-none"
                  >
                    <div className="relative">
                      <Thumb project={p} className="aspect-[4/3] w-full" />
                      <div className="absolute top-2 left-2 flex gap-1">
                        <Badge tone={p.isPublished ? 'success' : 'neutral'} dot className="bg-card/95">
                          {p.isPublished ? 'Published' : 'Hidden'}
                        </Badge>
                        {p.isFeatured && (
                          <Badge tone="info" className="bg-card/95">
                            <Star /> Home page
                          </Badge>
                        )}
                      </div>
                      {p.images.length > 0 && (
                        <span className="absolute right-2 bottom-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white">
                          {p.images.length} photo{p.images.length === 1 ? '' : 's'}
                        </span>
                      )}
                    </div>
                    <div className="p-3.5">
                      <p className="truncate text-[13.5px] font-semibold group-hover:text-primary">{p.title}</p>
                      <p className="mt-1 flex items-center gap-2 truncate text-[12px] text-muted-foreground">
                        {p.location && (
                          <span className="flex items-center gap-1">
                            <MapPin className="size-3" /> {p.location}
                          </span>
                        )}
                        {p.category && <span>· {p.category}</span>}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}

function Thumb({ project, className }: { project: Project; className?: string }) {
  const cover = project.images[0];
  return cover ? (
    <img
      src={cover.url}
      alt=""
      loading="lazy"
      className={cn('bg-muted object-cover', className)}
      style={{ objectPosition: `${cover.focalX ?? 50}% ${cover.focalY ?? 50}%` }}
    />
  ) : (
    <div className={cn('grid place-items-center bg-muted text-muted-foreground', className)}>
      <ImageOff className="size-5" aria-hidden />
    </div>
  );
}
