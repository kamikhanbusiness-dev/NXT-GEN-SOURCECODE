/**
 * The photos of one project: add (resized and compressed in the browser), crop & adjust, reorder by
 * dragging, choose the cover, write alt text and set the focus point used when a photo is cropped
 * to a card.
 */
import * as React from 'react';
import { toast } from 'sonner';
import { Crop, ImagePlus, Star, UploadCloud } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Badge } from '@/components/ui/badge';
import { SortableList } from '@/components/cms/SortableList';
import { toastError } from '@/lib/toast-error';
import { cn } from '@/lib/utils';
import { uploadPhoto, type ProjectImage } from './api';
import { altFromFileName, loadImage, preparePhoto, type PreparedPhoto } from './image-tools';
import { PhotoEditorDialog } from './PhotoEditorDialog';

const MAX_PHOTOS = 30;
const ACCEPT = 'image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,.heic,.heif';

type Editing = { source: Blob | string; name: string; index: number | null } | null;

export function PhotoGallery({
  images,
  onChange,
  disabled,
  error,
}: {
  images: ProjectImage[];
  onChange: (next: ProjectImage[]) => void;
  disabled?: boolean;
  error?: string;
}) {
  const [pending, setPending] = React.useState<string[]>([]);
  const [editing, setEditing] = React.useState<Editing>(null);
  const [over, setOver] = React.useState(false);
  const input = React.useRef<HTMLInputElement>(null);
  // Latest list for async uploads that finish after other edits.
  const latest = React.useRef(images);
  latest.current = images;

  const room = MAX_PHOTOS - images.length - pending.length;

  async function addFiles(files: File[]) {
    const photos = files.filter((f) => f.type.startsWith('image/') || /\.hei[cf]$/i.test(f.name));
    if (photos.length < files.length) toast.error('Only photos can be added here.');
    if (photos.length > room) toast.error(`A project can have up to ${MAX_PHOTOS} photos.`);
    const batch = photos.slice(0, Math.max(0, room));
    if (batch.length === 0) return;
    // One photo: open the editor first. Several: upload them all, then crop any that need it.
    if (batch.length === 1) {
      setEditing({ source: batch[0]!, name: batch[0]!.name, index: null });
      return;
    }
    setPending((p) => [...p, ...batch.map((f) => f.name)]);
    let added = 0;
    for (const f of batch) {
      try {
        const prepared = await preparePhoto(await loadImage(f), { name: f.name });
        const img = await uploadPhoto(prepared, altFromFileName(f.name));
        onChange([...latest.current, img]);
        added++;
      } catch (e) {
        toastError(e);
      } finally {
        setPending((p) => {
          const i = p.indexOf(f.name);
          return i < 0 ? p : [...p.slice(0, i), ...p.slice(i + 1)];
        });
      }
    }
    if (added) toast.success(`${added} photo${added === 1 ? '' : 's'} added. Save the project to keep them.`);
  }

  async function saveEdited(photo: PreparedPhoto) {
    if (!editing) return;
    const prev = editing.index === null ? null : latest.current[editing.index];
    const img = await uploadPhoto(photo, prev?.alt ?? altFromFileName(editing.name));
    if (editing.index === null) onChange([...latest.current, img]);
    else
      onChange(
        latest.current.map((x, i) =>
          i === editing.index ? { ...img, focalX: x.focalX ?? 50, focalY: x.focalY ?? 50 } : x,
        ),
      );
    setEditing(null);
  }

  const update = (i: number, patch: Partial<ProjectImage>) =>
    onChange(images.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  return (
    <div className="grid gap-3">
      <div
        onDragOver={(e) => {
          if (disabled || !e.dataTransfer.types.includes('Files')) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          if (disabled || !e.dataTransfer.files.length) return;
          e.preventDefault();
          setOver(false);
          void addFiles([...e.dataTransfer.files]);
        }}
        className={cn(
          'flex flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-6 text-center transition-colors',
          over ? 'border-primary bg-primary/5' : 'bg-muted/30',
          error && 'border-destructive',
        )}
      >
        <UploadCloud className="size-6 text-muted-foreground" aria-hidden />
        <p className="text-[13px] font-medium">Drop photos here</p>
        <p className="max-w-md text-[12px] text-muted-foreground">
          Straight from your phone is fine: photos are turned the right way up, resized and compressed before upload.
        </p>
        <input
          ref={input}
          type="file"
          accept={ACCEPT}
          multiple
          hidden
          onChange={(e) => {
            void addFiles([...(e.target.files ?? [])]);
            e.target.value = '';
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-1"
          disabled={disabled || room <= 0}
          onClick={() => input.current?.click()}
        >
          <ImagePlus /> Choose photos
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-[11.5px] text-destructive">
          {error}
        </p>
      )}

      {pending.length > 0 && (
        <ul className="grid gap-1.5" aria-live="polite">
          {pending.map((n, i) => (
            <li key={`${n}-${i}`} className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
              <Spinner /> Preparing {n}…
            </li>
          ))}
        </ul>
      )}

      {images.length > 0 && (
        <>
          <p className="text-[11.5px] text-muted-foreground">
            Drag to reorder. The first photo is the cover. Click a thumbnail to set the point that stays in view when it
            is cropped.
          </p>
          <SortableList
            items={images}
            onChange={onChange}
            canRemove={!disabled}
            itemLabel={(_, i) => `Photo ${i + 1}`}
            render={(img, i) => (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                <FocalThumb img={img} disabled={disabled} onFocal={(x, y) => update(i, { focalX: x, focalY: y })} />
                <div className="grid min-w-0 flex-1 gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {i === 0 ? (
                      <Badge tone="info">
                        <Star /> Cover
                      </Badge>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={disabled}
                        onClick={() => onChange([img, ...images.filter((_, j) => j !== i)])}
                      >
                        <Star /> Make cover
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={disabled}
                      onClick={() =>
                        setEditing({ source: img.url, name: img.url.split('/').pop() ?? 'photo', index: i })
                      }
                    >
                      <Crop /> Crop & adjust
                    </Button>
                    {img.width && img.height && (
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {img.width} × {img.height}
                      </span>
                    )}
                  </div>
                  <label className="grid gap-1">
                    <span className="text-[11.5px] text-muted-foreground">
                      Describe the photo (for Google and screen readers)
                    </span>
                    <Input
                      value={img.alt}
                      maxLength={200}
                      disabled={disabled}
                      placeholder="e.g. Daikin wall unit above a bedroom window"
                      onChange={(e) => update(i, { alt: e.target.value })}
                    />
                  </label>
                </div>
              </div>
            )}
          />
        </>
      )}

      <PhotoEditorDialog
        source={editing?.source ?? null}
        name={editing?.name ?? 'photo'}
        onClose={() => setEditing(null)}
        onSave={saveEdited}
      />
    </div>
  );
}

/** Thumbnail showing the whole photo; clicking sets the focus point. */
function FocalThumb({
  img,
  onFocal,
  disabled,
}: {
  img: ProjectImage;
  onFocal: (x: number, y: number) => void;
  disabled?: boolean;
}) {
  const fx = img.focalX ?? 50;
  const fy = img.focalY ?? 50;
  return (
    <button
      type="button"
      disabled={disabled}
      title="Click to set the focus point"
      aria-label={`Set focus point (now ${Math.round(fx)}% across, ${Math.round(fy)}% down)`}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const x = Math.round(((e.clientX - r.left) / r.width) * 100);
        const y = Math.round(((e.clientY - r.top) / r.height) * 100);
        onFocal(Math.min(100, Math.max(0, x)), Math.min(100, Math.max(0, y)));
      }}
      className="relative w-full shrink-0 cursor-crosshair overflow-hidden rounded-lg bg-muted sm:w-40"
    >
      <img src={img.url} alt="" className="block h-auto w-full" loading="lazy" />
      <span
        aria-hidden
        className="pointer-events-none absolute size-4 -translate-1/2 rounded-full border-2 border-white bg-primary/80 shadow-[0_0_0_2px_rgb(0_0_0/0.35)]"
        style={{ left: `${fx}%`, top: `${fy}%` }}
      />
    </button>
  );
}
