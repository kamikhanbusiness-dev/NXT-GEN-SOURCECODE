/**
 * Crop, rotate and touch up one photo before it goes on the website. The preview is a downscaled
 * canvas; the final image is rendered from the full-resolution original (see preparePhoto).
 */
import * as React from 'react';
import { toast } from 'sonner';
import { Check, RotateCcw, RotateCw, Sparkles, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import {
  AUTO_ENHANCE,
  NO_ADJUSTMENTS,
  PhotoError,
  canvasFiltersSupported,
  centredCrop,
  cssFilter,
  loadImage,
  preparePhoto,
  rotatedCanvas,
  rotatedSize,
  type Adjustments,
  type Crop,
  type PreparedPhoto,
  type Rotation,
} from './image-tools';

const ASPECTS = [
  { key: 'free', label: 'Free', ratio: null },
  { key: '4:3', label: '4:3', ratio: 4 / 3 },
  { key: '3:2', label: '3:2', ratio: 3 / 2 },
  { key: '16:9', label: '16:9', ratio: 16 / 9 },
  { key: '1:1', label: 'Square', ratio: 1 },
  { key: '3:4', label: 'Portrait', ratio: 3 / 4 },
] as const;
type AspectKey = (typeof ASPECTS)[number]['key'];

const MIN = 0.06;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

type Handle = 'nw' | 'ne' | 'sw' | 'se';
type Drag =
  { kind: 'move'; start: { x: number; y: number }; crop: Crop } | { kind: 'resize'; anchor: { x: number; y: number } };

/** New crop when a corner is dragged to `p`, keeping the opposite corner fixed. */
function resizeCrop(anchor: { x: number; y: number }, p: { x: number; y: number }, k: number | null): Crop {
  const dirX = p.x < anchor.x ? -1 : 1;
  const dirY = p.y < anchor.y ? -1 : 1;
  const maxW = dirX < 0 ? anchor.x : 1 - anchor.x;
  const maxH = dirY < 0 ? anchor.y : 1 - anchor.y;
  let w = Math.abs(p.x - anchor.x);
  let h = Math.abs(p.y - anchor.y);
  if (k) {
    // k = height per unit width (in fractions) for the locked aspect
    w = clamp(Math.max(w, h / k), MIN, Math.min(maxW, maxH / k));
    h = w * k;
  } else {
    w = clamp(w, MIN, maxW);
    h = clamp(h, MIN, maxH);
  }
  return { x: dirX < 0 ? anchor.x - w : anchor.x, y: dirY < 0 ? anchor.y - h : anchor.y, w, h };
}

export function PhotoEditorDialog({
  source,
  name,
  onClose,
  onSave,
}: {
  /** File picked by the user, or the URL of an uploaded photo. null = closed. */
  source: Blob | string | null;
  name: string;
  onClose: () => void;
  onSave: (photo: PreparedPhoto) => Promise<void>;
}) {
  const [img, setImg] = React.useState<ImageBitmap | HTMLImageElement | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [rotation, setRotation] = React.useState<Rotation>(0);
  const [aspect, setAspect] = React.useState<AspectKey>('free');
  const [crop, setCrop] = React.useState<Crop>({ x: 0, y: 0, w: 1, h: 1 });
  const [adjust, setAdjust] = React.useState<Adjustments>(NO_ADJUSTMENTS);
  const [saving, setSaving] = React.useState(false);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const frameRef = React.useRef<HTMLDivElement>(null);
  const drag = React.useRef<Drag | null>(null);

  // Load (or reset) whenever a new photo is opened.
  React.useEffect(() => {
    if (!source) return;
    let cancelled = false;
    setImg(null);
    setLoadError(null);
    setRotation(0);
    setAspect('free');
    setCrop({ x: 0, y: 0, w: 1, h: 1 });
    setAdjust(NO_ADJUSTMENTS);
    loadImage(source)
      .then((i) => !cancelled && setImg(i))
      .catch((e: unknown) =>
        setLoadError(
          e instanceof PhotoError ? e.message : 'This photo could not be opened for editing. Try uploading it again.',
        ),
      );
    return () => {
      cancelled = true;
    };
  }, [source]);

  const dims = img ? rotatedSize(img, rotation) : { w: 4, h: 3 };
  const ratio = ASPECTS.find((a) => a.key === aspect)!.ratio;
  const k = ratio ? dims.w / (ratio * dims.h) : null;

  // Draw the preview when the photo or rotation changes.
  React.useEffect(() => {
    if (!img || !canvasRef.current) return;
    const preview = rotatedCanvas(img, rotation, 1400);
    const c = canvasRef.current;
    c.width = preview.width;
    c.height = preview.height;
    c.getContext('2d')!.drawImage(preview, 0, 0);
  }, [img, rotation]);

  const pickAspect = (key: AspectKey) => {
    setAspect(key);
    setCrop(centredCrop(ASPECTS.find((a) => a.key === key)!.ratio, dims));
  };
  const rotate = (by: 90 | -90) => {
    const next = ((((rotation + by) % 360) + 360) % 360) as Rotation;
    setRotation(next);
    if (img) setCrop(centredCrop(ratio, rotatedSize(img, next)));
  };

  const point = (e: React.PointerEvent) => {
    const r = frameRef.current!.getBoundingClientRect();
    return { x: clamp((e.clientX - r.left) / r.width, 0, 1), y: clamp((e.clientY - r.top) / r.height, 0, 1) };
  };
  const startMove = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { kind: 'move', start: point(e), crop };
  };
  const startResize = (h: Handle) => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const anchor = {
      x: h === 'nw' || h === 'sw' ? crop.x + crop.w : crop.x,
      y: h === 'nw' || h === 'ne' ? crop.y + crop.h : crop.y,
    };
    drag.current = { kind: 'resize', anchor };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = point(e);
    if (d.kind === 'move') {
      setCrop({
        ...d.crop,
        x: clamp(d.crop.x + p.x - d.start.x, 0, 1 - d.crop.w),
        y: clamp(d.crop.y + p.y - d.start.y, 0, 1 - d.crop.h),
      });
    } else setCrop(resizeCrop(d.anchor, p, k));
  };
  const endDrag = () => {
    drag.current = null;
  };
  const nudge = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 0.05 : 0.01;
    const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
    const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
    if (!dx && !dy) return;
    e.preventDefault();
    setCrop((c) => ({ ...c, x: clamp(c.x + dx, 0, 1 - c.w), y: clamp(c.y + dy, 0, 1 - c.h) }));
  };

  async function save() {
    if (!img) return;
    setSaving(true);
    try {
      const photo = await preparePhoto(img, { rotation, crop, adjust, name });
      await onSave(photo);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not save the photo');
    } finally {
      setSaving(false);
    }
  }

  const outW = Math.round(crop.w * dims.w);
  const outH = Math.round(crop.h * dims.h);
  const scale = Math.min(1, 2400 / Math.max(outW, outH));
  const changed =
    rotation !== 0 || crop.w < 0.999 || crop.h < 0.999 || JSON.stringify(adjust) !== JSON.stringify(NO_ADJUSTMENTS);

  return (
    <Dialog open={!!source} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent
        title="Crop & adjust photo"
        description="Drag the box to choose what to keep, pick a shape, straighten with rotate, then brighten if needed."
        className="max-w-4xl"
      >
        <div className="grid gap-5 md:grid-cols-[1fr_220px]">
          <div className="grid min-h-[280px] place-items-center rounded-xl bg-[repeating-conic-gradient(#0000000a_0_25%,transparent_0_50%)] bg-[length:16px_16px] p-3">
            {loadError ? (
              <p className="max-w-sm text-center text-[13px] text-destructive">{loadError}</p>
            ) : !img ? (
              <Spinner />
            ) : (
              <div
                ref={frameRef}
                className="relative max-w-full touch-none overflow-hidden select-none"
                onPointerMove={onPointerMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
              >
                <canvas
                  ref={canvasRef}
                  className="block max-h-[52vh] max-w-full"
                  style={{ filter: canvasFiltersSupported ? cssFilter(adjust) : undefined }}
                />
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Crop area. Drag to move, use the arrow keys to nudge."
                  aria-valuetext={`${Math.round(crop.w * 100)}% by ${Math.round(crop.h * 100)}%`}
                  onPointerDown={startMove}
                  onKeyDown={nudge}
                  className="absolute cursor-move outline-none ring-2 ring-white shadow-[0_0_0_9999px_rgb(0_0_0/0.55)] focus-visible:ring-primary"
                  style={{
                    left: `${crop.x * 100}%`,
                    top: `${crop.y * 100}%`,
                    width: `${crop.w * 100}%`,
                    height: `${crop.h * 100}%`,
                  }}
                >
                  {/* rule-of-thirds guides */}
                  <div aria-hidden className="pointer-events-none absolute inset-0">
                    <div className="absolute inset-y-0 left-1/3 w-px bg-white/40" />
                    <div className="absolute inset-y-0 left-2/3 w-px bg-white/40" />
                    <div className="absolute inset-x-0 top-1/3 h-px bg-white/40" />
                    <div className="absolute inset-x-0 top-2/3 h-px bg-white/40" />
                  </div>
                  {(['nw', 'ne', 'sw', 'se'] as const).map((h) => (
                    <span
                      key={h}
                      aria-hidden
                      onPointerDown={startResize(h)}
                      className={cn(
                        'absolute size-4 rounded-sm border-2 border-white bg-primary shadow',
                        h === 'nw' && '-top-2 -left-2 cursor-nwse-resize',
                        h === 'ne' && '-top-2 -right-2 cursor-nesw-resize',
                        h === 'sw' && '-bottom-2 -left-2 cursor-nesw-resize',
                        h === 'se' && '-right-2 -bottom-2 cursor-nwse-resize',
                      )}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="grid content-start gap-5">
            <fieldset className="grid gap-2" disabled={!img}>
              <legend className="mb-2 text-[12.5px] font-medium">Shape</legend>
              <div className="grid grid-cols-3 gap-1.5">
                {ASPECTS.map((a) => (
                  <Button
                    key={a.key}
                    type="button"
                    size="sm"
                    variant={aspect === a.key ? 'default' : 'outline'}
                    aria-pressed={aspect === a.key}
                    onClick={() => pickAspect(a.key)}
                  >
                    {a.label}
                  </Button>
                ))}
              </div>
              <p className="text-[11.5px] text-muted-foreground">Website cards use 4:3. Free keeps any shape.</p>
            </fieldset>

            <fieldset className="grid gap-2" disabled={!img}>
              <legend className="mb-2 text-[12.5px] font-medium">Rotate</legend>
              <div className="grid grid-cols-2 gap-1.5">
                <Button type="button" size="sm" variant="outline" onClick={() => rotate(-90)}>
                  <RotateCcw /> Left
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => rotate(90)}>
                  <RotateCw /> Right
                </Button>
              </div>
            </fieldset>

            {canvasFiltersSupported && (
              <fieldset className="grid gap-3" disabled={!img}>
                <legend className="mb-2 flex w-full items-center justify-between text-[12.5px] font-medium">
                  Adjust
                </legend>
                {(
                  [
                    ['brightness', 'Brightness'],
                    ['contrast', 'Contrast'],
                    ['saturation', 'Colour'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="grid gap-1 text-[12px]">
                    <span className="flex justify-between text-muted-foreground">
                      {label}
                      <span className="tabular-nums">
                        {adjust[key] > 100 ? '+' : ''}
                        {adjust[key] - 100}
                      </span>
                    </span>
                    <input
                      type="range"
                      min={60}
                      max={140}
                      value={adjust[key]}
                      onChange={(e) => setAdjust((a) => ({ ...a, [key]: Number(e.target.value) }))}
                      className="w-full accent-[var(--primary)]"
                    />
                  </label>
                ))}
                <div className="grid grid-cols-2 gap-1.5">
                  <Button type="button" size="sm" variant="outline" onClick={() => setAdjust(AUTO_ENHANCE)}>
                    <Sparkles /> Enhance
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setAdjust(NO_ADJUSTMENTS)}>
                    <Undo2 /> Reset
                  </Button>
                </div>
              </fieldset>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12px] text-muted-foreground">
            {img
              ? `Saved at ${Math.round(outW * scale)} × ${Math.round(outH * scale)} px, compressed for fast loading.`
              : ' '}
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="button" onClick={save} disabled={!img || saving}>
              {saving ? <Spinner /> : <Check />}
              {changed ? 'Save photo' : 'Use as is'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
