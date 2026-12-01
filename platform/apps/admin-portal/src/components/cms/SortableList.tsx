/**
 * Drag-and-drop list: grab the handle to reorder. Keyboard: focus the handle and use ↑ / ↓.
 * Items are rendered by the caller; the list only handles order, removal and the drop indicator.
 */
import * as React from 'react';
import { GripVertical, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function SortableList<T>({
  items,
  onChange,
  render,
  itemLabel,
  onRemove,
  canRemove = true,
  className,
  compact,
}: {
  items: T[];
  onChange: (items: T[]) => void;
  render: (item: T, index: number) => React.ReactNode;
  /** Accessible name of an item, e.g. "Message 2" */
  itemLabel: (item: T, index: number) => string;
  /** Default removes the item from the list */
  onRemove?: (index: number) => void;
  canRemove?: boolean;
  className?: string;
  compact?: boolean;
}) {
  const [drag, setDrag] = React.useState<number | null>(null);
  const [over, setOver] = React.useState<number | null>(null);
  const [announce, setAnnounce] = React.useState('');

  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    const next = [...items];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x!);
    onChange(next);
    setAnnounce(`${itemLabel(x!, to)} moved to position ${to + 1} of ${items.length}`);
  };

  return (
    <>
      <ol
        className={cn('grid gap-2', className)}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(null)}
      >
        {items.map((item, i) => (
          <li
            key={i}
            onDragOver={(e) => {
              if (drag === null) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              setOver(i);
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (drag !== null) move(drag, i);
              setDrag(null);
              setOver(null);
            }}
            className={cn(
              'group/item relative flex items-start gap-2 rounded-xl border bg-card transition-[box-shadow,opacity,border-color]',
              compact ? 'p-1.5 pr-1' : 'p-2.5 pr-1.5',
              drag === i && 'opacity-40',
              over === i && drag !== null && drag !== i && 'border-primary ring-2 ring-primary/25',
            )}
          >
            <button
              type="button"
              draggable
              onDragStart={(e) => {
                setDrag(i);
                e.dataTransfer.effectAllowed = 'move';
                const row = (e.currentTarget as HTMLElement).closest('li');
                if (row) e.dataTransfer.setDragImage(row, 16, 16);
              }}
              onDragEnd={() => {
                setDrag(null);
                setOver(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  move(i, i - 1);
                } else if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  move(i, i + 1);
                }
              }}
              aria-label={`Reorder ${itemLabel(item, i)} (drag, or use the arrow keys)`}
              title="Drag to reorder"
              className={cn(
                'grid shrink-0 cursor-grab place-items-center rounded-md text-muted-foreground/70 hover:bg-accent hover:text-foreground active:cursor-grabbing',
                compact ? 'h-8 w-5' : 'h-9 w-6',
              )}
            >
              <GripVertical className="size-4" />
            </button>
            <div className="min-w-0 flex-1">{render(item, i)}</div>
            {canRemove && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className={cn(
                  'shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive',
                  !compact && 'mt-0.5',
                )}
                aria-label={`Remove ${itemLabel(item, i)}`}
                onClick={() => (onRemove ? onRemove(i) : onChange(items.filter((_, j) => j !== i)))}
              >
                <Trash2 />
              </Button>
            )}
          </li>
        ))}
      </ol>
      <span className="sr-only" aria-live="polite">
        {announce}
      </span>
    </>
  );
}
