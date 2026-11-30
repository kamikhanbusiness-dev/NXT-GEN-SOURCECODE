/** Navigation menus: header (with mega menus), red quick-links bar, footer links. Two levels deep. */
import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowDown, ArrowUp, ChevronRight, CornerDownRight, Plus, Sparkles, Trash2 } from 'lucide-react';
import { MENU_KEYS, menuSchema, type MenuItem, type MenuKey } from '@nxtgen/shared-types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/common/PageHeader';
import { ErrorState } from '@/components/common/ErrorState';
import { issuesToErrors, type Errors } from '@/components/cms/fields';
import { raw } from '@/components/resource/ResourcePage';
import { useAuth } from '@/lib/auth';
import { toastError } from '@/lib/toast-error';
import { ago, cn } from '@/lib/utils';
import { ICON_OPTIONS } from '@/features/pages/block-defs';
import { SaveBar, useDirtyGuard } from './SiteSettingsPage';

type Menus = Record<MenuKey, { data: MenuItem[]; version: number; updatedAt: string }>;

const META: Record<MenuKey, { label: string; description: string; children: boolean }> = {
  header: {
    label: 'Main navigation',
    description:
      'The menu across the top of every page. Items can have a drop-down, or list your services or areas automatically.',
    children: true,
  },
  topbar: {
    label: 'Quick links bar',
    description: 'The small red bar above the main menu on desktop.',
    children: false,
  },
  footer: { label: 'Footer links', description: 'Company links in the footer.', children: false },
};

const move = <T,>(a: T[], from: number, to: number) => {
  const n = [...a];
  const [x] = n.splice(from, 1);
  n.splice(to, 0, x!);
  return n;
};

function ItemRow({
  item,
  index,
  count,
  path,
  errors,
  onChange,
  onRemove,
  onMove,
  allowChildren,
  nested,
}: {
  item: MenuItem;
  index: number;
  count: number;
  path: string;
  errors: Errors;
  onChange: (i: MenuItem) => void;
  onRemove: () => void;
  onMove: (to: number) => void;
  allowChildren: boolean;
  nested?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const err = (k: string) => errors[`${path}.${k}`];
  const children = item.children ?? [];
  return (
    <div
      className={cn(
        'rounded-lg border bg-card',
        nested && 'bg-muted/30',
        Object.keys(errors).some((k) => k.startsWith(path)) && 'border-destructive/50',
      )}
    >
      <div className="grid gap-2 p-2.5 sm:grid-cols-[auto_1fr_1.3fr_auto] sm:items-start">
        <span className="hidden pt-2 sm:block">
          {nested ? (
            <CornerDownRight className="size-4 text-muted-foreground" />
          ) : (
            <span className="grid size-5 place-items-center rounded bg-muted text-[11px] font-medium text-muted-foreground tabular-nums">
              {index + 1}
            </span>
          )}
        </span>
        <div className="grid gap-1">
          <Input
            aria-label="Label"
            placeholder="Label"
            value={item.label}
            onChange={(e) => onChange({ ...item, label: e.target.value })}
            aria-invalid={!!err('label')}
          />
          {err('label') && <span className="text-xs text-destructive">{err('label')}</span>}
        </div>
        <div className="grid gap-1">
          <Input
            aria-label="Link"
            placeholder="/services"
            className="font-mono text-[12.5px]"
            value={item.href}
            onChange={(e) => onChange({ ...item, href: e.target.value })}
            aria-invalid={!!err('href')}
          />
          {err('href') && <span className="text-xs text-destructive">{err('href')}</span>}
        </div>
        <div className="flex items-center gap-0.5">
          {!nested && allowChildren && (
            <Button
              variant="ghost"
              size="sm"
              className="w-[104px] justify-start"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-label={`Options for ${item.label || 'this link'}`}
            >
              <ChevronRight className={cn('transition-transform', open && 'rotate-90')} />
              {item.auto ? (
                <Badge tone="info">Auto list</Badge>
              ) : children.length ? (
                `${children.length} sub-items`
              ) : (
                'Options'
              )}
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Move up"
            disabled={index === 0}
            onClick={() => onMove(index - 1)}
          >
            <ArrowUp />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Move down"
            disabled={index === count - 1}
            onClick={() => onMove(index + 1)}
          >
            <ArrowDown />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Remove"
            className="hover:text-destructive"
            onClick={onRemove}
          >
            <Trash2 />
          </Button>
        </div>
      </div>
      {!nested && allowChildren && open && (
        <div className="grid gap-3 border-t p-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="grid gap-1.5 text-[13px] font-medium">
              Drop-down
              <NativeSelect
                value={item.auto ?? (children.length ? 'custom' : 'none')}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === 'services' || v === 'areas') onChange({ ...item, auto: v, children: undefined });
                  else
                    onChange({
                      ...item,
                      auto: undefined,
                      children: v === 'custom' ? (children.length ? children : [{ label: '', href: '' }]) : undefined,
                    });
                }}
              >
                <option value="none">None</option>
                <option value="custom">My own links</option>
                <option value="services">All services (automatic)</option>
                <option value="areas">All areas (automatic)</option>
              </NativeSelect>
            </label>
            <label className="grid gap-1.5 text-[13px] font-medium">
              Icon
              <NativeSelect
                value={item.icon ?? ''}
                onChange={(e) => onChange({ ...item, icon: (e.target.value || undefined) as MenuItem['icon'] })}
              >
                <option value="">None</option>
                {ICON_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <label className="flex items-center justify-between gap-3 self-end rounded-lg border bg-card px-3 py-2 text-[13px] font-medium">
              Hide on small laptops
              <Switch
                checked={!!item.hideOnNarrow}
                onCheckedChange={(v) => onChange({ ...item, hideOnNarrow: v || undefined })}
              />
            </label>
          </div>
          {item.auto && (
            <p className="flex items-center gap-2 rounded-lg bg-secondary/50 px-3 py-2 text-[13px] text-secondary-foreground">
              <Sparkles className="size-4" />
              Lists every active {item.auto === 'services' ? 'service' : 'area'} automatically, so new ones appear
              without editing the menu.
            </p>
          )}
          {!item.auto && children.length > 0 && (
            <div className="grid gap-2">
              {children.map((c, j) => (
                <ItemRow
                  key={j}
                  nested
                  item={c}
                  index={j}
                  count={children.length}
                  path={`${path}.children.${j}`}
                  errors={errors}
                  allowChildren={false}
                  onChange={(v) => onChange({ ...item, children: children.map((x, k) => (k === j ? v : x)) })}
                  onRemove={() =>
                    onChange({
                      ...item,
                      children: children.filter((_, k) => k !== j).length
                        ? children.filter((_, k) => k !== j)
                        : undefined,
                    })
                  }
                  onMove={(to) => onChange({ ...item, children: move(children, j, to) })}
                />
              ))}
              {children.length < 20 && (
                <Button
                  variant="outline"
                  size="sm"
                  className="justify-self-start"
                  onClick={() => onChange({ ...item, children: [...children, { label: '', href: '' }] })}
                >
                  <Plus />
                  Add sub-item
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function MenusPage() {
  const qc = useQueryClient();
  const { can } = useAuth();
  const canEdit = can('admin');
  const q = useQuery({
    queryKey: ['menus'],
    queryFn: () => raw('GET', '/admin/v1/menus') as Promise<Menus>,
    refetchOnWindowFocus: false,
  });
  const [key, setKey] = React.useState<MenuKey>('header');
  const [items, setItems] = React.useState<Record<MenuKey, MenuItem[]> | null>(null);
  React.useEffect(() => {
    if (q.data)
      setItems(
        Object.fromEntries(MENU_KEYS.map((k) => [k, structuredClone(q.data[k].data)])) as Record<MenuKey, MenuItem[]>,
      );
  }, [q.data]);

  const list = items?.[key] ?? [];
  const parsed = menuSchema.safeParse({ items: list });
  const errors: Errors = parsed.success ? {} : issuesToErrors(parsed.error.issues);
  const dirtyKeys =
    items && q.data ? MENU_KEYS.filter((k) => JSON.stringify(items[k]) !== JSON.stringify(q.data[k].data)) : [];
  useDirtyGuard(dirtyKeys.length > 0);

  const save = useMutation({
    mutationFn: () =>
      raw('PUT', `/admin/v1/menus/${key}`, { version: q.data![key].version, items: parsed.data!.items }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['menus'] });
      toast.success(`${META[key].label} saved`, { description: 'The website updates within a few seconds.' });
    },
    onError: toastError,
  });

  if (q.error)
    return (
      <div className="rounded-xl border bg-card">
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      </div>
    );
  if (!items) return <Skeleton className="h-96 rounded-xl" />;
  const setList = (l: MenuItem[]) => setItems({ ...items, [key]: l });

  return (
    <>
      <PageHeader title="Menus" description="Links in the website’s header and footer." />
      <Tabs value={key} onValueChange={(v) => setKey(v as MenuKey)}>
        <TabsList>
          {MENU_KEYS.map((k) => (
            <TabsTrigger key={k} value={k}>
              {META[k].label}
              {dirtyKeys.includes(k) && <span className="size-1.5 rounded-full bg-warning" aria-label="unsaved" />}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <fieldset disabled={!canEdit} className="mt-5 max-w-4xl pb-24">
        <div className="rounded-xl border bg-card shadow-card">
          <header className="flex items-start justify-between gap-4 border-b px-5 py-4">
            <div>
              <h2 className="text-[14px] font-semibold">{META[key].label}</h2>
              <p className="mt-0.5 text-[13px] text-muted-foreground">{META[key].description}</p>
            </div>
            <span className="shrink-0 text-xs text-muted-foreground">Saved {ago(q.data![key].updatedAt)}</span>
          </header>
          <div className="grid gap-2 p-4">
            {list.length === 0 && <p className="py-6 text-center text-[13px] text-muted-foreground">No links yet.</p>}
            {list.map((it, i) => (
              <ItemRow
                key={i}
                item={it}
                index={i}
                count={list.length}
                path={`items.${i}`}
                errors={errors}
                allowChildren={META[key].children}
                onChange={(v) => setList(list.map((x, j) => (j === i ? v : x)))}
                onRemove={() => setList(list.filter((_, j) => j !== i))}
                onMove={(to) => setList(move(list, i, to))}
              />
            ))}
            {errors.items && <p className="text-xs text-destructive">{errors.items}</p>}
            {list.length < 12 && (
              <Button
                variant="outline"
                className="mt-1 justify-self-start border-dashed"
                onClick={() => setList([...list, { label: '', href: '' }])}
              >
                <Plus />
                Add link
              </Button>
            )}
          </div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Links: /page, /page#section, https://…, tel:… or {'{phoneHref}'} for your phone number.
        </p>
      </fieldset>
      <SaveBar
        dirty={dirtyKeys.includes(key)}
        canSave={canEdit}
        saving={save.isPending}
        errorCount={Object.keys(errors).length}
        onSave={() => save.mutate()}
        onReset={() => setList(structuredClone(q.data![key].data))}
      />
    </>
  );
}
