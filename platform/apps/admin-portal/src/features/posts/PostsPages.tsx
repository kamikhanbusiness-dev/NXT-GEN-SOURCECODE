/** Blog: article list and editor (rich text, cover image, SEO, publish now or schedule). */
import * as React from 'react';
import { Link, useBlocker, useNavigate, useParams } from 'react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertCircle,
  CalendarClock,
  Eye,
  EyeOff,
  ImageIcon,
  Loader2,
  MoreHorizontal,
  Newspaper,
  PenLine,
  Plus,
  Rocket,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { POST_STATUSES, postSchema, readingMinutes, type PostInput, type PostStatus } from '@nxtgen/shared-types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { useConfirm } from '@/components/common/ConfirmDialog';
import {
  Grid2,
  Section,
  SwitchField,
  TextAreaField,
  TextField,
  issuesToErrors,
  type Errors,
} from '@/components/cms/fields';
import { RichTextEditor } from '@/components/cms/RichTextEditor';
import { MediaPickerDialog } from '@/features/media/MediaLibrary';
import { raw } from '@/components/resource/ResourcePage';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { toastError } from '@/lib/toast-error';
import { ago, cn, dateOnly, dateTime, slugify, titleCase } from '@/lib/utils';
import { siteUrl } from '@/features/pages/api';

interface Post extends PostInput {
  id: string;
  status: PostStatus;
  publishedAt: string | null;
  readingMinutes: number;
  updatedAt: string;
  version: number;
  coverUrl?: string;
}

const api = {
  list: (q: { page: number; status?: string; q?: string }) =>
    raw('GET', '/admin/v1/posts', undefined, { pageSize: 20, ...q }) as Promise<{
      items: Post[];
      total: number;
      totalPages: number;
      page: number;
    }>,
  get: (id: string) => raw('GET', `/admin/v1/posts/${id}`) as Promise<Post>,
  create: (p: PostInput) => raw('POST', '/admin/v1/posts', p) as Promise<Post>,
  update: (id: string, version: number, post: PostInput) =>
    raw('PATCH', `/admin/v1/posts/${id}`, { version, post }) as Promise<Post>,
  publish: (id: string, version: number, publishAt?: string) =>
    raw('POST', `/admin/v1/posts/${id}/publish`, { version, publishAt }) as Promise<Post>,
  unpublish: (id: string, version: number) =>
    raw('POST', `/admin/v1/posts/${id}/unpublish`, { version }) as Promise<Post>,
  remove: (id: string, version: number) => raw('DELETE', `/admin/v1/posts/${id}`, { version }),
  preview: (id: string) => raw('POST', `/admin/v1/posts/${id}/preview-link`) as Promise<{ url: string }>,
};

const TONE: Record<PostStatus, 'neutral' | 'info' | 'success' | 'warning'> = {
  draft: 'neutral',
  scheduled: 'info',
  published: 'success',
  archived: 'neutral',
};
export const PostStatusBadge = ({ p }: { p: Pick<Post, 'status' | 'publishedAt'> }) => (
  <Badge tone={TONE[p.status]}>
    {p.status === 'scheduled' && <CalendarClock />}
    {p.status === 'scheduled' && p.publishedAt ? `Scheduled ${dateOnly(p.publishedAt)}` : titleCase(p.status)}
  </Badge>
);

// ---------------------------------------------------------------- list
export function PostsListPage() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = React.useState<string>('');
  const [q, setQ] = React.useState('');
  const [query, setQuery] = React.useState('');
  const [page, setPage] = React.useState(1);
  React.useEffect(() => {
    const t = setTimeout(() => {
      setQuery(q);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);
  const list = useQuery({
    queryKey: ['posts', status, query, page],
    queryFn: () => api.list({ page, status: status || undefined, q: query || undefined }),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Blog"
        description="Advice and news articles. Helpful posts bring visitors from Google and build trust."
        actions={
          can('editor') && (
            <Button asChild>
              <Link to="/posts/new">
                <PenLine />
                Write article
              </Link>
            </Button>
          )
        }
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="inline-flex flex-wrap gap-0.5 rounded-lg border bg-muted/60 p-0.5"
          role="tablist"
          aria-label="Filter by status"
        >
          {['', ...POST_STATUSES].map((s) => (
            <button
              key={s || 'all'}
              role="tab"
              aria-selected={status === s}
              onClick={() => {
                setStatus(s);
                setPage(1);
              }}
              className={cn(
                'h-8 rounded-md px-3 text-[13px] font-medium text-muted-foreground hover:text-foreground',
                status === s && 'bg-card text-foreground shadow-card',
              )}
            >
              {s ? titleCase(s) : 'All'}
            </button>
          ))}
        </div>
        <div className="relative sm:w-72">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search articles…"
            aria-label="Search articles"
            className="pl-8"
          />
        </div>
      </div>
      {list.error ? (
        <div className="rounded-xl border bg-card">
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        </div>
      ) : list.isPending ? (
        <div className="grid gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : !list.data?.items.length ? (
        <div className="rounded-xl border border-dashed bg-card">
          <EmptyState
            icon={Newspaper}
            title={query || status ? 'No articles match' : 'No articles yet'}
            description={
              query || status
                ? 'Try another filter.'
                : 'Answer the questions customers ask you most: costs, sizing, servicing, heat pumps.'
            }
            action={
              can('editor') &&
              !query &&
              !status && (
                <Button asChild variant="outline">
                  <Link to="/posts/new">
                    <Plus />
                    Write the first article
                  </Link>
                </Button>
              )
            }
          />
        </div>
      ) : (
        <ul className="grid gap-2.5">
          {list.data.items.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => navigate(`/posts/${p.id}`)}
                className="group flex w-full items-center gap-4 rounded-xl border bg-card p-3 text-left shadow-card transition-colors hover:border-foreground/15"
              >
                <span className="relative grid h-16 w-24 shrink-0 place-items-center overflow-hidden rounded-lg border bg-muted">
                  {p.coverUrl ? (
                    <img src={p.coverUrl} alt="" className="size-full object-cover" loading="lazy" />
                  ) : (
                    <ImageIcon className="size-5 text-muted-foreground/60" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-[14px] font-medium group-hover:text-primary">{p.title}</span>
                    <PostStatusBadge p={p} />
                  </span>
                  <span className="mt-0.5 line-clamp-1 text-[13px] text-muted-foreground">
                    {p.excerpt || 'No excerpt'}
                  </span>
                  <span className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                    {p.category && <span>{p.category}</span>}
                    <span>{p.readingMinutes} min read</span>
                    <span>Edited {ago(p.updatedAt)}</span>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {list.data && list.data.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-[13px] text-muted-foreground">
          <span className="tabular-nums">
            Page {list.data.page} of {list.data.totalPages} · {list.data.total} articles
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((x) => x - 1)}>
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= list.data.totalPages}
              onClick={() => setPage((x) => x + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------- editor
const EMPTY: PostInput = {
  title: '',
  slug: '',
  excerpt: '',
  body: '',
  coverUrl: undefined,
  coverAlt: '',
  category: '',
  tags: [],
  authorName: '',
  seo: { noindex: false },
};
const toInput = (p: Post): PostInput => ({
  title: p.title,
  slug: p.slug,
  excerpt: p.excerpt ?? '',
  body: p.body ?? '',
  coverUrl: p.coverUrl || undefined,
  coverAlt: p.coverAlt ?? '',
  category: p.category ?? '',
  tags: p.tags ?? [],
  authorName: p.authorName ?? '',
  seo: (p.seo as PostInput['seo']) ?? { noindex: false },
});

function ScheduleDialog({
  open,
  onOpenChange,
  onSchedule,
  busy,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSchedule: (iso: string) => void;
  busy: boolean;
}) {
  const [at, setAt] = React.useState('');
  const min = new Date(Date.now() + 5 * 60_000).toISOString().slice(0, 16);
  React.useEffect(() => {
    if (open) setAt(new Date(Date.now() + 864e5).toISOString().slice(0, 11) + '09:00');
  }, [open]);
  const valid = !!at && new Date(at).getTime() > Date.now();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Schedule publishing"
        description="The article goes live automatically at this time (UK time on your computer)."
      >
        <Input
          type="datetime-local"
          value={at}
          min={min}
          onChange={(e) => setAt(e.target.value)}
          aria-label="Publish at"
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={!valid || busy} onClick={() => onSchedule(new Date(at).toISOString())}>
            {busy ? <Loader2 className="animate-spin" /> : <CalendarClock />}
            Schedule
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function PostEditorPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const { can, me } = useAuth();
  const readOnly = !can('editor');
  const q = useQuery({
    queryKey: ['posts', 'one', id],
    queryFn: () => api.get(id!),
    enabled: !isNew,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  const [post, setPost] = React.useState<Post | null>(null);
  const [form, setForm] = React.useState<PostInput>(() => ({ ...EMPTY, authorName: me?.fullName ?? '' }));
  const [saved, setSaved] = React.useState(() => JSON.stringify({ ...EMPTY, authorName: me?.fullName ?? '' }));
  const [slugTouched, setSlugTouched] = React.useState(!isNew);
  const [showErrors, setShowErrors] = React.useState(false);
  const [serverErrors, setServerErrors] = React.useState<Errors>({});
  const [picker, setPicker] = React.useState(false);
  const [scheduling, setScheduling] = React.useState(false);
  const [tag, setTag] = React.useState('');

  React.useEffect(() => {
    if (q.data && q.data.id !== post?.id) {
      setPost(q.data);
      const f = toInput(q.data);
      setForm(f);
      setSaved(JSON.stringify(f));
    }
  }, [q.data, post?.id]);

  const parsed = React.useMemo(() => postSchema.safeParse(form), [form]);
  const errors: Errors = {
    ...(showErrors && !parsed.success ? issuesToErrors(parsed.error.issues) : {}),
    ...serverErrors,
  };
  const dirty = JSON.stringify(form) !== saved;
  const set = <K extends keyof PostInput>(k: K, v: PostInput[K]) => {
    setServerErrors((e) => {
      const n = { ...e };
      delete n[k as string];
      return n;
    });
    setForm((f) => ({ ...f, [k]: v }));
  };

  // Block leaving with unsaved edits; the only exception is the redirect from /posts/new to the created article.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty &&
      currentLocation.pathname !== nextLocation.pathname &&
      !(currentLocation.pathname === '/posts/new' && /^\/posts\/[0-9a-f-]{36}$/.test(nextLocation.pathname)),
  );
  React.useEffect(() => {
    if (blocker.state !== 'blocked') return;
    void confirm({
      title: 'Leave without saving?',
      description: 'Your changes to this article will be lost.',
      confirmLabel: 'Leave',
      destructive: true,
    }).then((ok) => (ok ? blocker.proceed() : blocker.reset()));
  }, [blocker.state]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const save = useMutation({
    mutationFn: async (): Promise<Post> => {
      setShowErrors(true);
      if (!parsed.success) throw new ApiError(400, 'VALIDATION_FAILED', 'Fix the highlighted fields first.');
      return isNew ? api.create(parsed.data) : api.update(post!.id, post!.version, parsed.data);
    },
    onSuccess: (p) => {
      setPost(p);
      const f = toInput(p);
      setForm(f);
      setSaved(JSON.stringify(f));
      setServerErrors({});
      qc.setQueryData(['posts', 'one', p.id], p);
      void qc.invalidateQueries({ queryKey: ['posts'] });
      if (isNew) {
        toast.success('Article saved as a draft');
        navigate(`/posts/${p.id}`, { replace: true });
      } else toast.success('Saved');
    },
    onError: (e) => {
      if (e instanceof ApiError && Object.keys(e.fields).length)
        setServerErrors(
          Object.fromEntries(Object.entries(e.fields).map(([k, v]) => [k.replace(/^post\./, ''), v[0]!])),
        );
      else if (e instanceof ApiError && e.code === 'DUPLICATE')
        setServerErrors({ slug: 'Another article already uses this address' });
      if (!(e instanceof ApiError && e.code === 'VALIDATION_FAILED' && !Object.keys(e.fields).length)) toastError(e);
      else toast.error(e.message);
    },
  });

  const lifecycle = useMutation({
    mutationFn: async (a: { publishAt?: string } | 'unpublish' | 'delete') => {
      let p = post!;
      if (dirty && a !== 'delete') p = await save.mutateAsync();
      if (a === 'unpublish') return api.unpublish(p.id, p.version);
      if (a === 'delete') {
        await api.remove(p.id, p.version);
        return null;
      }
      return api.publish(p.id, p.version, a.publishAt);
    },
    onSuccess: (p, a) => {
      void qc.invalidateQueries({ queryKey: ['posts'] });
      setScheduling(false);
      if (!p) {
        setSaved(JSON.stringify(form));
        toast.success('Article deleted');
        navigate('/posts');
        return;
      }
      setPost(p);
      toast.success(
        a === 'unpublish'
          ? 'Article unpublished'
          : p.status === 'scheduled'
            ? `Scheduled for ${dateTime(p.publishedAt)}`
            : 'Published',
        {
          action:
            p.status === 'published'
              ? { label: 'View', onClick: () => window.open(siteUrl(`/blog/${p.slug}`), '_blank', 'noopener') }
              : undefined,
        },
      );
    },
    onError: toastError,
  });

  const preview = useMutation({
    mutationFn: async () => {
      const win = window.open('about:blank', '_blank');
      const p = dirty ? await save.mutateAsync() : post!;
      const { url } = await api.preview(p.id);
      if (win) win.location.href = url;
    },
    onError: toastError,
  });

  if (!isNew && q.error)
    return (
      <div className="rounded-xl border bg-card">
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      </div>
    );
  if (!isNew && !post) return <Skeleton className="h-[600px] rounded-xl" />;

  const minutes = readingMinutes(form.body);
  const seo = form.seo ?? { noindex: false };
  const errorCount = Object.keys(errors).length;

  return (
    <>
      <PageHeader
        back={{ to: '/posts', label: 'All articles' }}
        title={form.title || (isNew ? 'New article' : 'Untitled')}
        meta={
          <>
            {post ? <PostStatusBadge p={post} /> : <Badge>Not saved yet</Badge>}
            {dirty && (
              <span className="inline-flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-warning" />
                Unsaved changes
              </span>
            )}
            {post && !dirty && <span>Saved {ago(post.updatedAt)}</span>}
            <span>{minutes} min read</span>
          </>
        }
        actions={
          !readOnly && (
            <>
              {errorCount > 0 && (
                <Badge tone="danger">
                  <AlertCircle />
                  {errorCount} to fix
                </Badge>
              )}
              {post && (
                <Button variant="outline" size="sm" onClick={() => preview.mutate()} disabled={preview.isPending}>
                  {preview.isPending ? <Loader2 className="animate-spin" /> : <Eye />}
                  Preview
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => save.mutate()}
                disabled={save.isPending || (!dirty && !isNew)}
              >
                {save.isPending ? <Loader2 className="animate-spin" /> : <Save />}
                {isNew ? 'Save draft' : 'Save'}
              </Button>
              {post && post.status !== 'published' && (
                <Button size="sm" onClick={() => lifecycle.mutate({})} disabled={lifecycle.isPending}>
                  {lifecycle.isPending ? <Loader2 className="animate-spin" /> : <Rocket />}
                  Publish
                </Button>
              )}
              {post && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon-sm" aria-label="More actions">
                      <MoreHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {post.status !== 'published' && (
                      <DropdownMenuItem onSelect={() => setScheduling(true)}>
                        <CalendarClock />
                        Schedule…
                      </DropdownMenuItem>
                    )}
                    {(post.status === 'published' || post.status === 'scheduled') && (
                      <DropdownMenuItem onSelect={() => lifecycle.mutate('unpublish')}>
                        <EyeOff />
                        Unpublish
                      </DropdownMenuItem>
                    )}
                    {post.status === 'published' && (
                      <DropdownMenuItem asChild>
                        <a href={siteUrl(`/blog/${post.slug}`)} target="_blank" rel="noreferrer">
                          <Eye />
                          View on website
                        </a>
                      </DropdownMenuItem>
                    )}
                    {can('admin') && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive [&_svg]:text-destructive"
                          onSelect={async () => {
                            if (
                              await confirm({
                                title: 'Delete this article?',
                                description: 'Add a redirect if other sites link to it.',
                                confirmLabel: 'Delete',
                                destructive: true,
                              })
                            )
                              lifecycle.mutate('delete');
                          }}
                        >
                          <Trash2 />
                          Delete
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </>
          )
        }
      />

      <fieldset disabled={readOnly} className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-5">
          <Section title="Article">
            <TextField
              label="Title"
              max={160}
              value={form.title}
              error={errors.title}
              placeholder="How much does air conditioning cost in Nottingham?"
              onChange={(v) => {
                set('title', v);
                if (!slugTouched) set('slug', slugify(v).slice(0, 100));
              }}
            />
            <TextAreaField
              label="Excerpt"
              max={300}
              rows={2}
              value={form.excerpt}
              error={errors.excerpt}
              onChange={(v) => set('excerpt', v)}
              hint="One or two sentences shown on the blog list and in social shares."
            />
            <RichTextEditor
              label="Body"
              value={form.body}
              onChange={(v) => set('body', v)}
              error={errors.body}
              minHeight={360}
              placeholder="Write the article. Use headings to break it into sections."
            />
          </Section>
        </div>

        <div className="grid min-w-0 gap-5 lg:sticky lg:top-20">
          <Section title="Cover image">
            {form.coverUrl ? (
              <div className="grid gap-3">
                <div className="group relative aspect-[16/9] overflow-hidden rounded-lg border">
                  <img src={form.coverUrl} alt="" className="size-full object-cover" />
                  <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                    <Button size="sm" variant="outline" onClick={() => setPicker(true)}>
                      Replace
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="outline"
                      aria-label="Remove cover"
                      onClick={() => set('coverUrl', undefined)}
                    >
                      <X />
                    </Button>
                  </div>
                </div>
                <TextField
                  label="Alt text"
                  max={160}
                  value={form.coverAlt}
                  error={errors.coverAlt}
                  onChange={(v) => set('coverAlt', v)}
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setPicker(true)}
                className="grid aspect-[16/9] place-items-center rounded-lg border border-dashed text-[13px] text-muted-foreground hover:border-primary hover:text-primary"
              >
                <span className="flex flex-col items-center gap-1.5">
                  <ImageIcon className="size-5" />
                  Choose a cover image
                </span>
              </button>
            )}
          </Section>
          <Section title="Details">
            <TextField
              label="Address"
              mono
              max={100}
              value={form.slug}
              error={errors.slug}
              hint={form.slug ? siteUrl(`/blog/${form.slug}`) : undefined}
              onChange={(v) => {
                setSlugTouched(true);
                set('slug', v.toLowerCase().replace(/[^a-z0-9-]/g, '-'));
              }}
            />
            <Grid2>
              <TextField
                label="Category"
                max={60}
                value={form.category}
                onChange={(v) => set('category', v)}
                placeholder="Advice"
              />
              <TextField label="Author" max={80} value={form.authorName} onChange={(v) => set('authorName', v)} />
            </Grid2>
            <div className="grid gap-1.5">
              <label htmlFor="post-tag" className="text-[13px] font-medium">
                Tags
              </label>
              <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-input bg-card p-1.5 shadow-card focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/20">
                {form.tags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex h-7 items-center gap-1 rounded-md border bg-muted pl-2 pr-1 text-xs font-medium"
                  >
                    {t}
                    <button
                      type="button"
                      aria-label={`Remove ${t}`}
                      className="grid size-5 place-items-center rounded hover:bg-background"
                      onClick={() =>
                        set(
                          'tags',
                          form.tags.filter((x) => x !== t),
                        )
                      }
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
                {form.tags.length < 10 && (
                  <input
                    id="post-tag"
                    value={tag}
                    maxLength={30}
                    onChange={(e) => setTag(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ',') && tag.trim()) {
                        e.preventDefault();
                        if (!form.tags.includes(tag.trim())) set('tags', [...form.tags, tag.trim()]);
                        setTag('');
                      }
                    }}
                    placeholder="Add tag…"
                    className="h-7 min-w-24 flex-1 bg-transparent px-1.5 text-[13px] outline-none placeholder:text-muted-foreground"
                  />
                )}
              </div>
            </div>
          </Section>
          <Section title="Search engines">
            <TextField
              label="SEO title"
              max={70}
              ideal={[30, 60]}
              value={seo.title ?? ''}
              onChange={(v) => set('seo', { ...seo, title: v || undefined })}
              placeholder={form.title}
              error={errors['seo.title']}
            />
            <TextAreaField
              label="Meta description"
              max={170}
              ideal={[120, 160]}
              rows={3}
              value={seo.description ?? ''}
              onChange={(v) => set('seo', { ...seo, description: v || undefined })}
              error={errors['seo.description']}
              hint="Leave empty to use the excerpt."
            />
            <SwitchField
              label="Hide from search engines"
              value={seo.noindex}
              onChange={(noindex) => set('seo', { ...seo, noindex })}
            />
          </Section>
        </div>
      </fieldset>

      <MediaPickerDialog
        open={picker}
        onOpenChange={setPicker}
        onPick={(m) => {
          set('coverUrl', m.url);
          if (!form.coverAlt) set('coverAlt', m.alt);
        }}
      />
      <ScheduleDialog
        open={scheduling}
        onOpenChange={setScheduling}
        busy={lifecycle.isPending}
        onSchedule={(publishAt) => lifecycle.mutate({ publishAt })}
      />
    </>
  );
}
