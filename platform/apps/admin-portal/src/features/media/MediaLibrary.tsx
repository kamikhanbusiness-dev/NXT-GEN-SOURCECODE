/**
 * Media library: drag-and-drop upload, search, alt text, delete. The same grid powers the
 * full page (manage) and the picker dialog used by page blocks and blog posts (pick).
 */
import * as React from 'react';
import { useSearchParams } from 'react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, Copy, ImagePlus, Loader2, Search, Trash2, UploadCloud } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { TextAreaField } from '@/components/cms/fields';
import { toastError } from '@/lib/toast-error';
import { useAuth } from '@/lib/auth';
import { cn, dateTime } from '@/lib/utils';
import { checkFile, deleteMedia, formatBytes, listMedia, updateAlt, uploadMedia, type MediaItem } from './api';

const KEY = ['media'];

function useUploader() {
  const qc = useQueryClient();
  const [pending, setPending] = React.useState<string[]>([]);
  const upload = async (files: File[]): Promise<MediaItem[]> => {
    const ok: MediaItem[] = [];
    const valid = files.filter((f) => {
      const p = checkFile(f);
      if (p) toast.error(p);
      return !p;
    });
    setPending((p) => [...p, ...valid.map((f) => f.name)]);
    await Promise.all(
      valid.map(async (f) => {
        try {
          ok.push(await uploadMedia(f));
        } catch (e) {
          toastError(e);
        } finally {
          setPending((p) => p.filter((n) => n !== f.name));
        }
      }),
    );
    if (ok.length) {
      toast.success(ok.length === 1 ? `${ok[0]!.fileName} uploaded` : `${ok.length} images uploaded`);
      void qc.invalidateQueries({ queryKey: KEY });
    }
    return ok;
  };
  return { upload, pending };
}

function DropZone({
  onFiles,
  compact,
  disabled,
}: {
  onFiles: (f: File[]) => void;
  compact?: boolean;
  disabled?: boolean;
}) {
  const [over, setOver] = React.useState(false);
  const input = React.useRef<HTMLInputElement>(null);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!disabled) onFiles([...e.dataTransfer.files]);
      }}
      className={cn(
        'flex items-center justify-center gap-3 rounded-xl border border-dashed bg-card text-center transition-colors',
        compact ? 'px-4 py-3' : 'flex-col px-6 py-8',
        over && 'border-primary bg-secondary/50',
        disabled && 'opacity-60',
      )}
    >
      <div
        className={cn(
          'grid place-items-center rounded-lg bg-secondary text-secondary-foreground',
          compact ? 'size-8' : 'size-10',
        )}
      >
        <UploadCloud className={compact ? 'size-4' : 'size-5'} aria-hidden />
      </div>
      <div className={cn('text-[13px]', compact && 'text-left')}>
        <p>
          <button
            type="button"
            disabled={disabled}
            className="font-medium text-primary hover:underline"
            onClick={() => input.current?.click()}
          >
            Choose images
          </button>{' '}
          or drag them here
        </p>
        <p className="text-xs text-muted-foreground">JPG, PNG, WebP, AVIF or SVG · up to 5 MB each</p>
      </div>
      <input
        ref={input}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/svg+xml,image/avif"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          onFiles([...(e.target.files ?? [])]);
          e.target.value = '';
        }}
      />
    </div>
  );
}

function MediaGrid({
  selectedId,
  onSelect,
  onUploaded,
  canUpload,
  compact,
}: {
  selectedId?: string;
  onSelect: (m: MediaItem) => void;
  onUploaded?: (m: MediaItem[]) => void;
  canUpload: boolean;
  compact?: boolean;
}) {
  const [q, setQ] = React.useState('');
  const [debounced, setDebounced] = React.useState('');
  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 250);
    return () => clearTimeout(t);
  }, [q]);
  const [page, setPage] = React.useState(1);
  const list = useQuery({
    queryKey: [...KEY, debounced, page],
    queryFn: () => listMedia({ q: debounced || undefined, page }),
    placeholderData: keepPreviousData,
  });
  const { upload, pending } = useUploader();

  return (
    <div className="grid gap-4">
      {canUpload && (
        <DropZone compact={compact} onFiles={(f) => void upload(f).then((ok) => ok.length && onUploaded?.(ok))} />
      )}
      <div className="relative max-w-xs">
        <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name or alt text…"
          aria-label="Search images"
          className="pl-8"
        />
      </div>
      {list.error ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : (
        <ul
          className={cn(
            'grid gap-3',
            compact ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5',
          )}
        >
          {pending.map((name) => (
            <li
              key={`p-${name}`}
              className="grid aspect-square place-items-center rounded-xl border bg-muted/50 text-xs text-muted-foreground"
            >
              <span className="flex flex-col items-center gap-2 px-2 text-center">
                <Loader2 className="size-4 animate-spin" />
                <span className="line-clamp-2 break-all">{name}</span>
              </span>
            </li>
          ))}
          {list.isPending
            ? Array.from({ length: 10 }).map((_, i) => (
                <li key={i}>
                  <Skeleton className="aspect-square rounded-xl" />
                </li>
              ))
            : list.data?.items.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(m)}
                    aria-pressed={selectedId === m.id}
                    className={cn(
                      'group relative block aspect-square w-full overflow-hidden rounded-xl border bg-[repeating-conic-gradient(var(--muted)_0_25%,transparent_0_50%)] bg-[length:16px_16px] transition-shadow hover:ring-2 hover:ring-ring/40',
                      selectedId === m.id && 'ring-2 ring-primary hover:ring-primary',
                    )}
                    title={m.alt || m.fileName}
                  >
                    <img src={m.url} alt={m.alt} loading="lazy" className="size-full object-cover" />
                    <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-5 text-left text-[11px] text-white opacity-0 transition-opacity group-hover:opacity-100">
                      {m.fileName}
                    </span>
                    {selectedId === m.id && (
                      <span className="absolute right-2 top-2 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground shadow">
                        <Check className="size-3" />
                      </span>
                    )}
                    {!m.alt.trim() && (
                      <span className="absolute left-2 top-2 rounded-md bg-warning px-1.5 py-0.5 text-[10px] font-medium text-white">
                        No alt text
                      </span>
                    )}
                  </button>
                </li>
              ))}
        </ul>
      )}
      {list.data && list.data.items.length === 0 && !pending.length && (
        <EmptyState
          icon={ImagePlus}
          title={debounced ? 'No images match' : 'No images yet'}
          description={
            debounced
              ? 'Try another word.'
              : 'Upload photos of installs, the team and the van to use across the website.'
          }
        />
      )}
      {list.data && list.data.totalPages > 1 && (
        <div className="flex items-center justify-between text-[13px] text-muted-foreground">
          <span className="tabular-nums">
            {list.data.total} images · page {list.data.page} of {list.data.totalPages}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= list.data.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Details({ item, onClose }: { item: MediaItem; onClose: () => void }) {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const { can } = useAuth();
  const [alt, setAlt] = React.useState(item.alt);
  const [copied, setCopied] = React.useState(false);
  React.useEffect(() => setAlt(item.alt), [item]);
  const save = useMutation({
    mutationFn: () => updateAlt(item, alt.trim()),
    onSuccess: () => {
      toast.success('Alt text saved');
      void qc.invalidateQueries({ queryKey: KEY });
    },
    onError: toastError,
  });
  const del = useMutation({
    mutationFn: () => deleteMedia(item),
    onSuccess: () => {
      toast.success('Image deleted');
      onClose();
      void qc.invalidateQueries({ queryKey: KEY });
    },
    onError: toastError,
  });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(item.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error('Copy failed: select the address and copy it manually');
    }
  };
  return (
    <aside
      className="animate-slide-in rounded-xl border bg-card shadow-card lg:sticky lg:top-20"
      aria-label="Image details"
    >
      <div className="aspect-[4/3] overflow-hidden rounded-t-xl border-b bg-[repeating-conic-gradient(var(--muted)_0_25%,transparent_0_50%)] bg-[length:16px_16px]">
        <img src={item.url} alt={item.alt} className="size-full object-contain" />
      </div>
      <div className="grid gap-4 p-4">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium" title={item.fileName}>
            {item.fileName}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            {item.width && item.height ? `${item.width} × ${item.height} · ` : ''}
            {formatBytes(item.sizeBytes)} · {dateTime(item.createdAt)}
          </p>
        </div>
        <TextAreaField
          label="Alt text"
          hint="Describe the picture for screen readers and Google, e.g. “Engineer fitting a wall unit in a Nottingham living room”."
          value={alt}
          onChange={setAlt}
          max={160}
          rows={3}
          disabled={!can('editor')}
        />
        <div className="flex flex-wrap gap-2">
          {can('editor') && (
            <Button size="sm" disabled={alt.trim() === item.alt || save.isPending} onClick={() => save.mutate()}>
              {save.isPending && <Loader2 className="animate-spin" />}
              Save alt text
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => void copy()}>
            {copied ? <Check /> : <Copy />}
            {copied ? 'Copied' : 'Copy URL'}
          </Button>
          {can('editor') && (
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={async () => {
                if (
                  await confirm({
                    title: 'Delete this image?',
                    description: 'Pages or posts that still use it will show a broken image until you replace it.',
                    confirmLabel: 'Delete',
                    destructive: true,
                  })
                )
                  del.mutate();
              }}
            >
              <Trash2 />
              Delete
            </Button>
          )}
        </div>
      </div>
    </aside>
  );
}

export function MediaLibraryPage() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = React.useState<MediaItem | null>(null);
  React.useEffect(() => {
    if (params.get('upload')) {
      setParams({}, { replace: true });
      document.querySelector<HTMLButtonElement>('main button[class*="text-primary"]')?.focus();
    }
  }, [params, setParams]);
  return (
    <>
      <PageHeader
        title="Media library"
        description="Images for pages, blog posts and the team section. Good alt text helps SEO and accessibility."
      />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
        <MediaGrid
          canUpload={can('editor')}
          selectedId={selected?.id}
          onSelect={setSelected}
          onUploaded={(m) => setSelected(m[0]!)}
        />
        {selected ? (
          <Details item={selected} onClose={() => setSelected(null)} />
        ) : (
          <div className="hidden rounded-xl border border-dashed p-6 text-center text-[13px] text-muted-foreground lg:block">
            Select an image to see its details, edit the alt text or copy its address.
          </div>
        )}
      </div>
    </>
  );
}

/** Dialog for choosing (or uploading) an image. */
export function MediaPickerDialog({
  open,
  onOpenChange,
  onPick,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onPick: (m: MediaItem) => void;
}) {
  const { can } = useAuth();
  const [selected, setSelected] = React.useState<MediaItem | null>(null);
  React.useEffect(() => {
    if (open) setSelected(null);
  }, [open]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Choose an image"
        description="Pick from the library or upload a new one."
        className="max-w-3xl"
      >
        <div className="max-h-[60vh] overflow-y-auto pr-1">
          <MediaGrid
            compact
            canUpload={can('editor')}
            selectedId={selected?.id}
            onSelect={setSelected}
            onUploaded={(m) => setSelected(m[0]!)}
          />
        </div>
        <div className="flex items-center justify-between gap-3 border-t pt-4">
          <p className="min-w-0 truncate text-[13px] text-muted-foreground">
            {selected ? selected.fileName : 'No image selected'}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              disabled={!selected}
              onClick={() => {
                onPick(selected!);
                onOpenChange(false);
              }}
            >
              Use image
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
