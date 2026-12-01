/**
 * Page builder. The draft autosaves (drafts never affect the live site); Publish makes it live and
 * the website refreshes within seconds. Validation uses the same pageDocumentSchema as the API.
 */
import * as React from 'react';
import { useBlocker, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertCircle,
  Check,
  CloudOff,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  History,
  Loader2,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Rocket,
  Search,
  Settings2,
  Trash2,
  Undo2,
} from 'lucide-react';
import { pageDocumentSchema, type Block, type BlockType, type PageDocument } from '@nxtgen/shared-types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ErrorState } from '@/components/common/ErrorState';
import { useConfirm } from '@/components/common/ConfirmDialog';
import {
  Section,
  SwitchField,
  TextAreaField,
  TextField,
  hasErrorUnder,
  issuesToErrors,
  type Errors,
} from '@/components/cms/fields';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { toastError } from '@/lib/toast-error';
import { ago, cn, dateTime } from '@/lib/utils';
import { BLOCKS, BLOCK_GROUPS, blockSummary, blockTitle, newBlock } from './block-defs';
import { BlockForm } from './BlockForm';
import { pagesApi, siteUrl, type PageDetail } from './api';
import { PageStatusBadge } from './PagesListPage';

type Selection = 'page' | string;
type SaveState = 'saved' | 'dirty' | 'saving' | 'invalid' | 'error';

const stable = (d: PageDocument) => JSON.stringify(d);

// ---------------------------------------------------------------- add block
function AddBlockDialog({
  open,
  onOpenChange,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onAdd: (t: BlockType) => void;
}) {
  const [q, setQ] = React.useState('');
  React.useEffect(() => {
    if (open) setQ('');
  }, [open]);
  const match = (t: BlockType) => `${BLOCKS[t].label} ${BLOCKS[t].description}`.toLowerCase().includes(q.toLowerCase());
  const types = Object.keys(BLOCKS) as BlockType[];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Add a block"
        description="Blocks stack from top to bottom. You can reorder them afterwards."
        className="max-w-2xl"
      >
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search blocks…"
            aria-label="Search blocks"
            className="h-9 w-full rounded-lg border border-input bg-card pl-8 pr-3 text-[13.5px] outline-none focus:border-ring focus:ring-3 focus:ring-ring/20"
          />
        </div>
        <div className="max-h-[55vh] space-y-5 overflow-y-auto pr-1">
          {BLOCK_GROUPS.map((g) => {
            const list = types.filter((t) => BLOCKS[t].group === g && match(t));
            if (!list.length) return null;
            return (
              <div key={g}>
                <p className="mb-2 text-xs font-medium text-muted-foreground">{g}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {list.map((t) => {
                    const d = BLOCKS[t];
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          onAdd(t);
                          onOpenChange(false);
                        }}
                        className="flex items-start gap-3 rounded-xl border bg-card p-3 text-left transition-colors hover:border-primary/50 hover:bg-secondary/40 focus-visible:border-primary"
                      >
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-secondary-foreground">
                          <d.icon className="size-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[13.5px] font-medium">{d.label}</span>
                          <span className="block text-xs text-muted-foreground">{d.description}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------- outline
function Outline({
  doc,
  selected,
  errors,
  onSelect,
  onChange,
  onAdd,
  readOnly,
}: {
  doc: PageDocument;
  selected: Selection;
  errors: Errors;
  onSelect: (s: Selection) => void;
  onChange: (blocks: Block[]) => void;
  onAdd: () => void;
  readOnly: boolean;
}) {
  const [drag, setDrag] = React.useState<number | null>(null);
  const [over, setOver] = React.useState<number | null>(null);
  const blocks = doc.blocks;
  const move = (from: number, to: number) => {
    if (from === to) return;
    const next = [...blocks];
    const [b] = next.splice(from, 1);
    next.splice(to > from ? to - 1 : to, 0, b!);
    onChange(next);
  };
  const pageBad = hasErrorUnder(errors, 'title') || hasErrorUnder(errors, 'seo');
  return (
    <nav aria-label="Page structure" className="grid min-w-0 gap-1.5 [&>*]:min-w-0">
      <button
        type="button"
        onClick={() => onSelect('page')}
        className={cn(
          'flex items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left text-[13px] transition-colors',
          selected === 'page' ? 'border-primary/50 bg-secondary/60' : 'border-transparent hover:bg-accent',
        )}
      >
        <Settings2 className="size-4 shrink-0 text-muted-foreground" />
        <span className="flex-1 font-medium">Page settings &amp; SEO</span>
        {pageBad && <AlertCircle className="size-4 text-destructive" aria-label="Has problems" />}
      </button>
      <div className="my-1 flex items-center justify-between px-1">
        <p className="text-xs font-medium text-muted-foreground">Blocks · {blocks.length}</p>
      </div>
      <ol className="grid min-w-0 gap-1" onDragLeave={() => setOver(null)}>
        {blocks.map((b, i) => {
          const d = BLOCKS[b.type];
          const bad = hasErrorUnder(errors, `blocks.${i}`);
          const active = selected === b.id;
          return (
            <li
              key={b.id}
              draggable={!readOnly}
              onDragStart={(e) => {
                setDrag(i);
                e.dataTransfer.effectAllowed = 'move';
              }}
              onDragEnd={() => {
                setDrag(null);
                setOver(null);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                setOver(e.clientY < r.top + r.height / 2 ? i : i + 1);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (drag !== null && over !== null) move(drag, over);
                setDrag(null);
                setOver(null);
              }}
              className={cn('relative min-w-0', drag === i && 'opacity-40')}
            >
              {over === i && drag !== null && (
                <span className="absolute -top-[3px] left-2 right-2 h-0.5 rounded bg-primary" aria-hidden />
              )}
              {over === i + 1 && i === blocks.length - 1 && drag !== null && (
                <span className="absolute -bottom-[3px] left-2 right-2 h-0.5 rounded bg-primary" aria-hidden />
              )}
              <button
                type="button"
                onClick={() => onSelect(b.id)}
                aria-current={active ? 'true' : undefined}
                className={cn(
                  'group flex w-full items-center gap-2 rounded-lg border px-1.5 py-2 text-left transition-colors',
                  active ? 'border-primary/50 bg-secondary/60' : 'border-transparent hover:bg-accent',
                  b.hidden && 'opacity-60',
                )}
              >
                {!readOnly && (
                  <GripVertical
                    className="size-3.5 shrink-0 cursor-grab text-muted-foreground/60 group-hover:text-muted-foreground"
                    aria-hidden
                  />
                )}
                <span
                  className={cn(
                    'grid size-7 shrink-0 place-items-center rounded-md',
                    active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                  )}
                >
                  <d.icon className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn('block truncate text-[13px] font-medium', bad && 'text-destructive')}>
                    {blockTitle(b)}
                  </span>
                  <span className="block truncate text-[11.5px] text-muted-foreground">
                    {d.label}
                    {blockSummary(b) && ` · ${blockSummary(b)}`}
                  </span>
                </span>
                {b.hidden && <EyeOff className="size-3.5 shrink-0 text-muted-foreground" aria-label="Hidden" />}
                {bad && <AlertCircle className="size-4 shrink-0 text-destructive" aria-label="Has problems" />}
              </button>
            </li>
          );
        })}
      </ol>
      {!readOnly && (
        <Button variant="outline" className="mt-1 border-dashed" onClick={onAdd}>
          <Plus />
          Add block
        </Button>
      )}
    </nav>
  );
}

// ---------------------------------------------------------------- page settings / SEO
function GooglePreview({ title, description, url }: { title: string; description: string; url: string }) {
  return (
    <div className="rounded-lg border bg-card p-4" aria-label="Google search preview">
      <p className="mb-2 text-[11px] font-medium text-muted-foreground">Google preview</p>
      <p className="truncate text-xs text-[#4d5156] dark:text-[#bdc1c6]">{url.replace(/^https?:\/\//, '')}</p>
      <p className="mt-0.5 truncate text-[17px] leading-snug text-[#1a0dab] dark:text-[#8ab4f8]">
        {title || 'Page title'}
      </p>
      <p className="mt-0.5 line-clamp-2 text-[13px] text-[#4d5156] dark:text-[#bdc1c6]">
        {description ||
          'Add a meta description so Google shows your own summary instead of picking text from the page.'}
      </p>
    </div>
  );
}

function PageSettings({
  doc,
  page,
  onChange,
  errors,
  readOnly,
}: {
  doc: PageDocument;
  page: PageDetail;
  onChange: (d: PageDocument) => void;
  errors: Errors;
  readOnly: boolean;
}) {
  const seo = doc.seo ?? { noindex: false };
  const setSeo = (patch: Partial<typeof seo>) => onChange({ ...doc, seo: { ...seo, ...patch } });
  const template = '%s | NXTGEN Air Conditioning';
  return (
    <div className="grid gap-5">
      <Section
        title="Page"
        description={page.kind === 'system' ? 'A built-in page: its address is fixed.' : `Lives at ${page.path}`}
      >
        <TextField
          label="Page title"
          max={120}
          value={doc.title}
          onChange={(title) => onChange({ ...doc, title })}
          error={errors.title}
          disabled={readOnly}
          hint="Shown in the browser tab and used for the SEO title unless you set one below."
        />
      </Section>
      <Section title="Search engines" description="How this page appears on Google and when shared on social media.">
        <TextField
          label="SEO title"
          max={70}
          ideal={[30, 60]}
          value={seo.title ?? ''}
          onChange={(v) => setSeo({ title: v || undefined })}
          error={errors['seo.title']}
          placeholder={doc.title}
          hint="50–60 characters is ideal. Leave empty to use the page title."
          disabled={readOnly}
        />
        <TextAreaField
          label="Meta description"
          max={170}
          ideal={[120, 160]}
          rows={3}
          value={seo.description ?? ''}
          onChange={(v) => setSeo({ description: v || undefined })}
          error={errors['seo.description']}
          hint="120–160 characters is ideal: what the page offers and why to click."
          disabled={readOnly}
        />
        <GooglePreview
          title={template.replace('%s', seo.title || doc.title)}
          description={seo.description ?? ''}
          url={siteUrl(page.path)}
        />
        <TextField
          label="Social sharing image"
          value={seo.ogImage ?? ''}
          onChange={(v) => setSeo({ ogImage: v || undefined })}
          error={errors['seo.ogImage']}
          placeholder="https://…"
          hint="Optional, 1200 × 630 px. Copy an image address from the Media library."
          mono
          disabled={readOnly}
        />
        <TextField
          label="Canonical URL"
          value={seo.canonical ?? ''}
          onChange={(v) => setSeo({ canonical: v || undefined })}
          error={errors['seo.canonical']}
          placeholder={siteUrl(page.path)}
          hint="Leave empty unless this page duplicates another one."
          mono
          disabled={readOnly}
        />
        <SwitchField
          label="Hide from search engines"
          hint="Adds noindex. Use for thank-you pages or private offers."
          value={seo.noindex}
          onChange={(noindex) => setSeo({ noindex })}
          disabled={readOnly}
        />
      </Section>
    </div>
  );
}

// ---------------------------------------------------------------- dialogs
function PublishDialog({
  open,
  onOpenChange,
  onPublish,
  busy,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onPublish: (note: string) => void;
  busy: boolean;
}) {
  const [note, setNote] = React.useState('');
  React.useEffect(() => {
    if (open) setNote('');
  }, [open]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Publish changes"
        description="The website updates within a few seconds. Earlier versions stay in History."
      >
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            onPublish(note.trim());
          }}
        >
          <TextField
            label="What changed? (optional)"
            max={200}
            value={note}
            onChange={setNote}
            placeholder="e.g. Updated summer offer"
            hint="Shown in the version history."
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <Rocket />}
              Publish now
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function HistoryDialog({
  id,
  open,
  onOpenChange,
  onRestore,
  canRestore,
}: {
  id: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onRestore: (n: number) => void;
  canRestore: boolean;
}) {
  const q = useQuery({ queryKey: ['pages', id, 'revisions'], queryFn: () => pagesApi.revisions(id), enabled: open });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Version history"
        description="Every publish is saved. Restoring loads that version into your draft; publish to make it live."
      >
        <div className="max-h-[55vh] overflow-y-auto">
          {q.isPending ? (
            <div className="grid gap-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-12" />
              ))}
            </div>
          ) : q.error ? (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          ) : !q.data?.length ? (
            <p className="py-8 text-center text-[13px] text-muted-foreground">
              Not published yet. Versions appear here after the first publish.
            </p>
          ) : (
            <ol className="relative grid gap-1 border-l pl-5">
              {q.data.map((r, i) => (
                <li
                  key={r.revisionNo}
                  className="relative flex items-start justify-between gap-3 rounded-lg px-2 py-2 hover:bg-accent/60"
                >
                  <span
                    className={cn(
                      'absolute -left-[25px] top-3.5 size-2.5 rounded-full border-2 border-card',
                      i === 0 ? 'bg-success' : 'bg-muted-foreground/40',
                    )}
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium">
                      Version {r.revisionNo}
                      {i === 0 && (
                        <Badge tone="success" className="ml-2">
                          Live
                        </Badge>
                      )}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {r.note || 'No note'} · {r.authorName ?? 'Unknown'} · {dateTime(r.createdAt)}
                    </p>
                  </div>
                  {canRestore && (
                    <Button variant="ghost" size="sm" onClick={() => onRestore(r.revisionNo)}>
                      <RotateCcw />
                      Restore
                    </Button>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SaveIndicator({ state, savedAt }: { state: SaveState; savedAt: string | null }) {
  const map: Record<SaveState, { icon: React.ReactNode; text: string; cls?: string }> = {
    saved: {
      icon: <Check className="size-3.5" />,
      text: savedAt ? `Draft saved ${ago(savedAt)}` : 'All changes saved',
    },
    dirty: { icon: <span className="size-1.5 rounded-full bg-warning" />, text: 'Unsaved changes' },
    saving: { icon: <Loader2 className="size-3.5 animate-spin" />, text: 'Saving draft…' },
    invalid: {
      icon: <AlertCircle className="size-3.5" />,
      text: 'Fix the highlighted problems to save',
      cls: 'text-destructive',
    },
    error: {
      icon: <CloudOff className="size-3.5" />,
      text: 'Not saved: retrying on next change',
      cls: 'text-destructive',
    },
  };
  const s = map[state];
  return (
    <span
      className={cn('inline-flex items-center gap-1.5 text-xs text-muted-foreground', s.cls)}
      role="status"
      aria-live="polite"
    >
      {s.icon}
      {s.text}
    </span>
  );
}

// ---------------------------------------------------------------- editor
export function PageEditorPage() {
  const { id = '' } = useParams();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { can } = useAuth();
  const readOnly = !can('editor');
  const q = useQuery({
    queryKey: ['pages', id],
    queryFn: () => pagesApi.get(id),
    refetchOnWindowFocus: false,
    staleTime: Infinity,
  });

  const [page, setPage] = React.useState<PageDetail | null>(null);
  const [doc, setDoc] = React.useState<PageDocument | null>(null);
  const [savedDoc, setSavedDoc] = React.useState<string>('');
  const [selected, setSelected] = React.useState<Selection>('page');
  const [saveState, setSaveState] = React.useState<SaveState>('saved');
  const [adding, setAdding] = React.useState(false);
  const [publishing, setPublishing] = React.useState(false);
  const [history, setHistory] = React.useState(false);
  const saving = React.useRef<Promise<PageDetail | null> | null>(null);

  const load = React.useCallback((p: PageDetail) => {
    const d = {
      title: p.draft.title ?? '',
      seo: p.draft.seo ?? { noindex: false },
      blocks: p.draft.blocks ?? [],
    } as PageDocument;
    setPage(p);
    setDoc(d);
    setSavedDoc(stable(d));
    setSaveState('saved');
    setSelected((s) => (s === 'page' || d.blocks.some((b) => b.id === s) ? s : 'page'));
  }, []);
  React.useEffect(() => {
    if (q.data && (!page || q.data.id !== page.id)) load(q.data);
  }, [q.data, page, load]);

  const parsed = React.useMemo(() => (doc ? pageDocumentSchema.safeParse(doc) : null), [doc]);
  const errors = React.useMemo<Errors>(
    () => (parsed && !parsed.success ? issuesToErrors(parsed.error.issues) : {}),
    [parsed],
  );
  const errorCount = Object.keys(errors).length;
  const dirty = !!doc && stable(doc) !== savedDoc;

  const saveNow = React.useCallback(async (): Promise<PageDetail | null> => {
    if (!doc || !page || readOnly) return page;
    if (saving.current) await saving.current;
    if (stable(doc) === savedDoc) return page;
    if (!parsed?.success) {
      setSaveState('invalid');
      return null;
    }
    setSaveState('saving');
    const sent = stable(doc);
    const run = (async () => {
      try {
        const res = await pagesApi.saveDraft(page.id, page.version, parsed.data);
        setPage(res);
        setSavedDoc(sent);
        setSaveState('saved');
        qc.setQueryData(['pages', id], res);
        void qc.invalidateQueries({ queryKey: ['pages'], exact: true });
        return res;
      } catch (e) {
        setSaveState('error');
        if (e instanceof ApiError && e.code === 'VERSION_CONFLICT') {
          toast.error('Someone else saved this page', {
            description: 'Reload to see their changes. Your edits are still on screen.',
            action: { label: 'Reload', onClick: () => void q.refetch().then((r) => r.data && load(r.data)) },
          });
        } else toastError(e);
        return null;
      } finally {
        saving.current = null;
      }
    })();
    saving.current = run;
    return run;
  }, [doc, page, parsed, savedDoc, readOnly, qc, id, q, load]);

  // Autosave 1.2 s after the last change (drafts never touch the live site).
  React.useEffect(() => {
    if (!dirty || readOnly) return;
    if (!parsed?.success) {
      setSaveState('invalid');
      return;
    }
    setSaveState('dirty');
    const t = setTimeout(() => void saveNow(), 1200);
    return () => clearTimeout(t);
  }, [doc]); // eslint-disable-line react-hooks/exhaustive-deps

  // ⌘S / Ctrl S
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saveNow();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [saveNow]);

  // Don't lose work: browser close + in-app navigation.
  React.useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname,
  );
  React.useEffect(() => {
    if (blocker.state !== 'blocked') return;
    void (async () => {
      if (parsed?.success && (await saveNow())) return blocker.proceed();
      const leave = await confirm({
        title: 'Leave without saving?',
        description: 'Your latest changes have problems, so they could not be saved as a draft.',
        confirmLabel: 'Leave',
        destructive: true,
      });
      if (leave) blocker.proceed();
      else blocker.reset();
    })();
  }, [blocker.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const publish = useMutation({
    mutationFn: async (note: string) => {
      const p = await saveNow();
      if (!p) throw new ApiError(400, 'VALIDATION_FAILED', 'Fix the highlighted problems before publishing.');
      return pagesApi.publish(p.id, p.version, note);
    },
    onSuccess: (s) => {
      setPublishing(false);
      setPage((p) => (p ? { ...p, ...s } : p));
      void qc.invalidateQueries({ queryKey: ['pages'] });
      toast.success('Published', {
        description: 'The website updates within a few seconds.',
        action: { label: 'View', onClick: () => window.open(siteUrl(s.path), '_blank', 'noopener') },
      });
    },
    onError: toastError,
  });

  const action = useMutation({
    mutationFn: async (a: 'discard' | 'unpublish' | 'delete' | { restore: number }) => {
      if (!page) return;
      if (a === 'discard') load(await pagesApi.discard(page.id, page.version));
      else if (a === 'unpublish') setPage({ ...page, ...(await pagesApi.unpublish(page.id, page.version)) });
      else if (a === 'delete') {
        await pagesApi.remove(page.id, page.version);
        setSavedDoc(stable(doc!));
        navigate('/pages');
      } else load(await pagesApi.restore(page.id, a.restore, page.version));
    },
    onSuccess: (_, a) => {
      void qc.invalidateQueries({ queryKey: ['pages'] });
      toast.success(
        a === 'discard'
          ? 'Changes discarded'
          : a === 'unpublish'
            ? 'Page taken offline'
            : a === 'delete'
              ? 'Page deleted'
              : 'Version restored into your draft',
      );
    },
    onError: toastError,
  });

  const preview = useMutation({
    mutationFn: async () => {
      const win = window.open('about:blank', '_blank');
      await saveNow();
      const { url } = await pagesApi.previewLink(id);
      if (win) win.location.href = url;
      else window.open(url, '_blank', 'noopener');
    },
    onError: toastError,
  });

  if (q.error)
    return (
      <div className="rounded-xl border bg-card">
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      </div>
    );
  if (!page || !doc)
    return (
      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <Skeleton className="h-96 rounded-xl" />
        <Skeleton className="h-[600px] rounded-xl" />
      </div>
    );

  const setBlocks = (blocks: Block[]) => setDoc({ ...doc, blocks });
  const index = doc.blocks.findIndex((b) => b.id === selected);
  const block = index >= 0 ? doc.blocks[index]! : null;
  const updateBlock = (b: Block) => setBlocks(doc.blocks.map((x, i) => (i === index ? b : x)));
  const status = dirty || page.status === 'changed' ? (page.publishedAt ? 'changed' : 'draft') : page.status;

  return (
    <div className="-mt-2">
      {/* Editor bar */}
      <div className="sticky top-14 z-20 -mx-4 mb-6 border-b bg-background/85 px-4 py-3 backdrop-blur-md lg:-mx-8 lg:px-8">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2.5">
              <h1 className="truncate text-[17px] font-semibold tracking-tight">{doc.title || 'Untitled page'}</h1>
              <PageStatusBadge status={status} />
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              <a
                href={siteUrl(page.path)}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-[11.5px] text-muted-foreground hover:text-foreground"
              >
                {page.path}
              </a>
              {!readOnly && <SaveIndicator state={saveState} savedAt={saveState === 'saved' ? page.updatedAt : null} />}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {errorCount > 0 && (
              <Badge tone="danger">
                <AlertCircle />
                {errorCount} {errorCount === 1 ? 'problem' : 'problems'}
              </Badge>
            )}
            <Button variant="ghost" size="sm" onClick={() => setHistory(true)}>
              <History />
              History
            </Button>
            <Button variant="outline" size="sm" onClick={() => preview.mutate()} disabled={preview.isPending}>
              {preview.isPending ? <Loader2 className="animate-spin" /> : <Eye />}
              Preview
            </Button>
            {!readOnly && (
              <Button
                size="sm"
                onClick={() => setPublishing(true)}
                disabled={errorCount > 0 || (!dirty && page.status === 'published')}
                title={errorCount ? 'Fix the problems first' : undefined}
              >
                <Rocket />
                {page.publishedAt ? 'Publish changes' : 'Publish'}
              </Button>
            )}
            {!readOnly && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" aria-label="More actions">
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    disabled={page.status !== 'changed' && !dirty}
                    onSelect={async () => {
                      if (
                        await confirm({
                          title: 'Discard unpublished changes?',
                          description: 'The draft goes back to what is live now.',
                          confirmLabel: 'Discard',
                          destructive: true,
                        })
                      )
                        action.mutate('discard');
                    }}
                  >
                    <Undo2 />
                    Discard changes
                  </DropdownMenuItem>
                  {page.publishedAt && page.kind === 'custom' && (
                    <DropdownMenuItem
                      onSelect={async () => {
                        if (
                          await confirm({
                            title: 'Take this page offline?',
                            description: 'Visitors get a “not found” page until you publish again.',
                            confirmLabel: 'Unpublish',
                            destructive: true,
                          })
                        )
                          action.mutate('unpublish');
                      }}
                    >
                      <EyeOff />
                      Unpublish
                    </DropdownMenuItem>
                  )}
                  {page.kind === 'custom' && can('admin') && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-destructive [&_svg]:text-destructive"
                        onSelect={async () => {
                          if (
                            await confirm({
                              title: `Delete “${doc.title}”?`,
                              description:
                                'The page and its history are removed. Add a redirect if other sites link to it.',
                              confirmLabel: 'Delete page',
                              destructive: true,
                            })
                          )
                            action.mutate('delete');
                        }}
                      >
                        <Trash2 />
                        Delete page
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-[136px]">
          <div className="scrollbar-thin overflow-x-hidden rounded-xl border bg-card p-2 shadow-card lg:max-h-[calc(100dvh-160px)] lg:overflow-y-auto">
            <Outline
              doc={doc}
              selected={selected}
              errors={errors}
              onSelect={setSelected}
              onChange={setBlocks}
              onAdd={() => setAdding(true)}
              readOnly={readOnly}
            />
          </div>
        </aside>

        <div className="min-w-0">
          {selected === 'page' || !block ? (
            <PageSettings doc={doc} page={page} onChange={setDoc} errors={errors} readOnly={readOnly} />
          ) : (
            <Section
              key={block.id}
              title={
                <span className="flex items-center gap-2">
                  {React.createElement(BLOCKS[block.type].icon, { className: 'size-4 text-primary' })}
                  {BLOCKS[block.type].label}
                  {block.hidden && <Badge>Hidden</Badge>}
                </span>
              }
              description={BLOCKS[block.type].description}
              actions={
                !readOnly && (
                  <>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => updateBlock({ ...block, hidden: !block.hidden })}
                      title={block.hidden ? 'Show on the website' : 'Hide without deleting'}
                    >
                      {block.hidden ? <Eye /> : <EyeOff />}
                      {block.hidden ? 'Show' : 'Hide'}
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label="Block actions">
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onSelect={() => {
                            const copy = {
                              ...structuredClone(block),
                              id: newBlock(block.type).id,
                              anchor: undefined,
                            } as Block;
                            const next = [...doc.blocks];
                            next.splice(index + 1, 0, copy);
                            setBlocks(next);
                            setSelected(copy.id);
                          }}
                        >
                          <Copy />
                          Duplicate
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive [&_svg]:text-destructive"
                          onSelect={async () => {
                            if (
                              await confirm({
                                title: `Remove “${blockTitle(block)}”?`,
                                description: 'You can undo this by discarding changes before you publish.',
                                confirmLabel: 'Remove',
                                destructive: true,
                              })
                            ) {
                              setBlocks(doc.blocks.filter((b) => b.id !== block.id));
                              setSelected(doc.blocks[index + 1]?.id ?? doc.blocks[index - 1]?.id ?? 'page');
                            }
                          }}
                        >
                          <Trash2 />
                          Remove block
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </>
                )
              }
            >
              <fieldset disabled={readOnly} className="contents">
                <BlockForm block={block} onChange={updateBlock} errors={errors} path={`blocks.${index}`} />
              </fieldset>
            </Section>
          )}
          {errors.blocks && (
            <p className="mt-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-[13px] text-destructive">
              {errors.blocks}
            </p>
          )}
        </div>
      </div>

      <AddBlockDialog
        open={adding}
        onOpenChange={setAdding}
        onAdd={(t) => {
          const b = newBlock(t);
          const at = index >= 0 ? index + 1 : doc.blocks.length;
          const next = [...doc.blocks];
          next.splice(at, 0, b);
          setBlocks(next);
          setSelected(b.id);
        }}
      />
      <PublishDialog
        open={publishing}
        onOpenChange={setPublishing}
        busy={publish.isPending}
        onPublish={(note) => publish.mutate(note)}
      />
      <HistoryDialog
        id={id}
        open={history}
        onOpenChange={setHistory}
        canRestore={!readOnly}
        onRestore={async (n) => {
          if (
            await confirm({
              title: `Restore version ${n}?`,
              description: 'It replaces your current draft. The live page does not change until you publish.',
              confirmLabel: 'Restore',
            })
          ) {
            setHistory(false);
            action.mutate({ restore: n });
          }
        }}
      />
    </div>
  );
}
