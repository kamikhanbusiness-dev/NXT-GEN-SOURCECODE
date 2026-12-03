import * as React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ExternalLink, FilePlus2, FileStack, Lock, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { TextField } from '@/components/cms/fields';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { toastError } from '@/lib/toast-error';
import { ago, slugify } from '@/lib/utils';
import { pagesApi, siteUrl, type PageStatus, type PageSummary } from './api';

export function PageStatusBadge({ status }: { status: PageStatus }) {
  if (status === 'published')
    return (
      <Badge tone="success">
        <span className="size-1.5 rounded-full bg-current" aria-hidden />
        Live
      </Badge>
    );
  if (status === 'changed')
    return (
      <Badge tone="warning">
        <span className="size-1.5 rounded-full bg-current" aria-hidden />
        Unpublished changes
      </Badge>
    );
  return (
    <Badge>
      <span className="size-1.5 rounded-full border border-current" aria-hidden />
      Draft
    </Badge>
  );
}

function NewPageDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [title, setTitle] = React.useState('');
  const [slug, setSlug] = React.useState('');
  const [touched, setTouched] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  React.useEffect(() => {
    if (open) {
      setTitle('');
      setSlug('');
      setTouched(false);
      setErrors({});
    }
  }, [open]);
  const create = useMutation({
    mutationFn: () => pagesApi.create(title.trim(), slug),
    onSuccess: (p) => {
      void qc.invalidateQueries({ queryKey: ['pages'] });
      toast.success('Page created as a draft');
      onOpenChange(false);
      navigate(`/pages/${p.id}`);
    },
    onError: (e) => {
      if (e instanceof ApiError && Object.keys(e.fields).length)
        setErrors(Object.fromEntries(Object.entries(e.fields).map(([k, v]) => [k, v[0]!])));
      else if (e instanceof ApiError && e.code === 'DUPLICATE') setErrors({ slug: 'A page already uses this address' });
      else toastError(e);
    },
  });
  const slugOk = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="New page"
        description="It starts as a draft. Add blocks, preview it, then publish when ready."
      >
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) return setErrors({ title: 'Give the page a title' });
            if (!slugOk) return setErrors({ slug: 'Use lowercase words separated by hyphens' });
            create.mutate();
          }}
        >
          <TextField
            label="Title"
            max={120}
            value={title}
            error={errors.title}
            placeholder="Heat pump grants"
            onChange={(v) => {
              setTitle(v);
              if (!touched) setSlug(slugify(v).slice(0, 80));
            }}
          />
          <TextField
            label="Address"
            mono
            value={slug}
            error={errors.slug}
            hint={slug ? siteUrl(`/${slug}`) : 'Filled in from the title.'}
            onChange={(v) => {
              setTouched(true);
              setSlug(
                v
                  .toLowerCase()
                  .replace(/[^a-z0-9-]/g, '-')
                  .slice(0, 80),
              );
            }}
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending && <Spinner />}
              Create page
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Row({ p }: { p: PageSummary }) {
  const navigate = useNavigate();
  return (
    <tr
      className="group cursor-pointer border-b transition-colors last:border-0 hover:bg-muted/40"
      onClick={() => navigate(`/pages/${p.id}`)}
    >
      <td className="py-3 pl-4 pr-3">
        <Link to={`/pages/${p.id}`} className="flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
          <span className="grid size-8 shrink-0 place-items-center rounded-lg border bg-muted/50 text-muted-foreground">
            {p.kind === 'system' ? (
              <Lock className="size-3.5" aria-label="Built-in page" />
            ) : (
              <FileStack className="size-3.5" />
            )}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13.5px] font-medium">{p.title}</span>
            <span className="block truncate font-mono text-[11.5px] text-muted-foreground">{p.path}</span>
          </span>
        </Link>
      </td>
      <td className="px-3 py-3">
        <PageStatusBadge status={p.status} />
      </td>
      <td className="hidden px-3 py-3 text-[13px] text-muted-foreground tabular-nums md:table-cell">{p.blockCount}</td>
      <td className="hidden px-3 py-3 text-[13px] text-muted-foreground lg:table-cell">{ago(p.updatedAt)}</td>
      <td className="py-3 pl-3 pr-4 text-right">
        {p.status !== 'draft' && (
          <Button
            variant="ghost"
            size="icon-sm"
            asChild
            className="opacity-60 group-hover:opacity-100"
            onClick={(e) => e.stopPropagation()}
          >
            <a
              href={siteUrl(p.path)}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open ${p.title} on the website`}
              title="Open on the website"
            >
              <ExternalLink />
            </a>
          </Button>
        )}
      </td>
    </tr>
  );
}

export function PagesListPage() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = React.useState(false);
  React.useEffect(() => {
    if (params.get('new') && can('editor')) {
      setCreating(true);
      setParams({}, { replace: true });
    }
  }, [params, setParams, can]);
  const q = useQuery({ queryKey: ['pages'], queryFn: pagesApi.list });
  const system = q.data?.filter((p) => p.kind === 'system') ?? [];
  const custom = q.data?.filter((p) => p.kind === 'custom') ?? [];
  const changed = q.data?.filter((p) => p.status === 'changed').length ?? 0;

  const table = (rows: PageSummary[], caption: string) => (
    <div className="overflow-hidden rounded-xl border bg-card shadow-card">
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
          <tr>
            <th className="h-9 pl-4 pr-3 text-left font-medium">Page</th>
            <th className="h-9 px-3 text-left font-medium">Status</th>
            <th className="hidden h-9 px-3 text-left font-medium md:table-cell">Blocks</th>
            <th className="hidden h-9 px-3 text-left font-medium lg:table-cell">Edited</th>
            <th className="h-9 pl-3 pr-4">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <Row key={p.id} p={p} />
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <>
      <PageHeader
        title="Pages"
        description="Every page on the website is built from blocks. Edit a draft, preview it on the real site, then publish."
        meta={changed > 0 && <Badge tone="warning">{changed} with unpublished changes</Badge>}
        actions={
          can('editor') && (
            <Button onClick={() => setCreating(true)}>
              <Plus />
              New page
            </Button>
          )
        }
      />
      {q.error ? (
        <div className="rounded-xl border bg-card">
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        </div>
      ) : q.isPending ? (
        <div className="grid gap-2 rounded-xl border bg-card p-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-10" />
          ))}
        </div>
      ) : (
        <div className="grid gap-8">
          <section className="grid gap-3">
            <h2 className="text-[13px] font-medium text-muted-foreground">Main pages</h2>
            {table(system, 'Main pages')}
          </section>
          <section className="grid gap-3">
            <h2 className="text-[13px] font-medium text-muted-foreground">Your pages</h2>
            {custom.length ? (
              table(custom, 'Custom pages')
            ) : (
              <div className="rounded-xl border border-dashed bg-card">
                <EmptyState
                  icon={FilePlus2}
                  title="No extra pages yet"
                  description="Add landing pages for offers, grants or campaigns. They get their own address, like /heat-pump-grants."
                  action={
                    can('editor') && (
                      <Button variant="outline" onClick={() => setCreating(true)}>
                        <Plus />
                        New page
                      </Button>
                    )
                  }
                />
              </div>
            )}
          </section>
        </div>
      )}
      <NewPageDialog open={creating} onOpenChange={setCreating} />
    </>
  );
}
