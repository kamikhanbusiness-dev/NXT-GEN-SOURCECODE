/**
 * Notification bell: new website enquiries, call-backs, quote requests, quotations, bookings and
 * reviews (rows created by a DB trigger, see migration 0009). Checks every 20 s, also in the background.
 * When something new arrives: toast with "Open", optional chime, optional desktop notification,
 * and the unread count in the browser tab title.
 */
import * as React from 'react';
import { useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Popover as P } from 'radix-ui';
import { toast } from 'sonner';
import {
  Bell,
  BellRing,
  CalendarCheck,
  CalendarClock,
  CalendarX,
  CheckCheck,
  FileText,
  Inbox,
  Mail,
  MessageSquare,
  PhoneCall,
  Settings2,
  Star,
  UserPlus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { raw } from '@/components/resource/ResourcePage';
import { cn } from '@/lib/utils';
import { formatDistanceToNowStrict } from 'date-fns';

export interface AdminNotification {
  id: string;
  kind:
    | 'callback'
    | 'quote_request'
    | 'enquiry'
    | 'lead'
    | 'quotation'
    | 'booking'
    | 'booking_moved'
    | 'booking_cancelled'
    | 'review';
  title: string;
  body: string;
  link: string;
  createdAt: string;
  unread: boolean;
}
type Feed = { items: AdminNotification[]; unread: number; seenAt: string };

const KIND: Record<AdminNotification['kind'], { icon: React.ElementType; tone: string; label: string }> = {
  callback: { icon: PhoneCall, tone: 'bg-destructive/10 text-destructive', label: 'Call-back' },
  quote_request: { icon: FileText, tone: 'bg-primary/10 text-primary', label: 'Quote request' },
  enquiry: { icon: Mail, tone: 'bg-info/10 text-info', label: 'Enquiry' },
  lead: { icon: UserPlus, tone: 'bg-info/10 text-info', label: 'Lead' },
  quotation: { icon: FileText, tone: 'bg-primary/10 text-primary', label: 'Quotation' },
  booking: { icon: CalendarCheck, tone: 'bg-success/10 text-success', label: 'Booking' },
  booking_moved: { icon: CalendarClock, tone: 'bg-warning/10 text-warning', label: 'Booking moved' },
  booking_cancelled: { icon: CalendarX, tone: 'bg-muted text-muted-foreground', label: 'Cancelled' },
  review: { icon: Star, tone: 'bg-warning/10 text-warning', label: 'Review' },
};

const PREFS_KEY = 'nxtgen-notification-prefs';
type Prefs = { sound: boolean; desktop: boolean };
const loadPrefs = (): Prefs => {
  try {
    return { sound: true, desktop: false, ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') };
  } catch {
    return { sound: true, desktop: false };
  }
};

/** Short two-note chime made with Web Audio (no sound file to load). */
function chime() {
  try {
    const Ctx =
      window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [880, 1318.5].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      const t = ctx.currentTime + i * 0.12;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.15, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.4);
    });
    setTimeout(() => void ctx.close(), 900);
  } catch {
    /* audio blocked until the user has interacted with the page */
  }
}

const ago = (d: string) => formatDistanceToNowStrict(new Date(d), { addSuffix: true });

function Item({ n, onOpen }: { n: AdminNotification; onOpen: (n: AdminNotification) => void }) {
  const k = KIND[n.kind] ?? KIND.lead;
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(n)}
        className={cn(
          'flex w-full gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors hover:bg-accent',
          n.unread && 'bg-secondary/40',
        )}
      >
        <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg', k.tone)}>
          <k.icon className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-start gap-2">
            <span
              className={cn('line-clamp-2 flex-1 text-[13px] leading-snug', n.unread ? 'font-semibold' : 'font-medium')}
            >
              {n.title}
            </span>
            {n.unread && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
          </span>
          {n.body && <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{n.body}</span>}
          <span className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="font-medium">{k.label}</span>·<span>{ago(n.createdAt)}</span>
          </span>
        </span>
      </button>
    </li>
  );
}

export function NotificationBell() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const [filter, setFilter] = React.useState<'all' | 'unread'>('all');
  const [showPrefs, setShowPrefs] = React.useState(false);
  const [prefs, setPrefs] = React.useState<Prefs>(loadPrefs);
  const savePrefs = (p: Prefs) => {
    setPrefs(p);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(p));
    } catch {
      /* private mode */
    }
  };

  const q = useQuery({
    queryKey: ['notifications'],
    queryFn: () => raw('GET', '/admin/v1/notifications', undefined, { limit: 30 }) as Promise<Feed>,
    refetchInterval: 20_000,
    refetchIntervalInBackground: true,
    staleTime: 10_000,
  });
  const seen = useMutation({
    mutationFn: () => raw('POST', '/admin/v1/notifications/seen') as Promise<{ seenAt: string }>,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const openItem = React.useCallback(
    (n: AdminNotification) => {
      setOpen(false);
      navigate(n.link);
    },
    [navigate],
  );

  // Announce items that arrive while the portal is open (not the ones already there on load).
  const newest = React.useRef<number | null>(null);
  React.useEffect(() => {
    const items = q.data?.items;
    if (!items) return;
    const top = items.length ? Number(items[0]!.id) : 0;
    if (newest.current === null) {
      newest.current = top;
      return;
    }
    const fresh = items.filter((n) => Number(n.id) > newest.current!).reverse();
    newest.current = Math.max(newest.current, top);
    if (!fresh.length) return;
    if (prefs.sound) chime();
    for (const n of fresh.slice(-3)) {
      toast(n.title, {
        description: n.body || KIND[n.kind]?.label,
        icon: React.createElement((KIND[n.kind] ?? KIND.lead).icon, { className: 'size-4' }),
        action: { label: 'Open', onClick: () => openItem(n) },
        duration: 10_000,
      });
      if (prefs.desktop && document.hidden && 'Notification' in window && Notification.permission === 'granted') {
        const dn = new Notification(n.title, { body: n.body, tag: `nxtgen-${n.id}`, icon: '/favicon.svg' });
        dn.onclick = () => {
          window.focus();
          openItem(n);
        };
      }
    }
    if (fresh.length > 3)
      toast(`${fresh.length - 3} more new notifications`, { action: { label: 'View', onClick: () => setOpen(true) } });
  }, [q.data, prefs, openItem]);

  // Unread count in the browser tab: "(3) NXTGEN Admin".
  const unread = q.data?.unread ?? 0;
  React.useEffect(() => {
    const base = document.title.replace(/^\(\d+\+?\)\s*/, '');
    document.title = unread ? `(${unread > 99 ? '99+' : unread}) ${base}` : base;
  }, [unread]);

  const items = (q.data?.items ?? []).filter((n) => filter === 'all' || n.unread);
  const desktopState = typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;

  return (
    <P.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setShowPrefs(false);
        // Closing the panel marks everything seen (items stay highlighted while it is open).
        if (!o && unread > 0) seen.mutate();
      }}
    >
      <P.Trigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className="relative"
          aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
          title="Notifications"
        >
          {unread ? <BellRing /> : <Bell />}
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 animate-pop place-items-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground ring-2 ring-background tabular-nums">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </Button>
      </P.Trigger>
      <P.Portal>
        <P.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className="z-50 flex max-h-[min(560px,calc(100dvh-80px))] w-[380px] max-w-[calc(100vw-24px)] animate-pop flex-col overflow-hidden rounded-xl border bg-popover shadow-pop data-[state=closed]:animate-pop-out"
        >
          <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
            <div>
              <p className="text-[14px] font-semibold">Notifications</p>
              <p className="text-xs text-muted-foreground">{unread ? `${unread} new` : 'You’re all caught up'}</p>
            </div>
            <div className="flex items-center gap-1">
              {unread > 0 && (
                <Button variant="ghost" size="sm" onClick={() => seen.mutate()} disabled={seen.isPending}>
                  <CheckCheck />
                  Mark all read
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Notification settings"
                aria-pressed={showPrefs}
                onClick={() => setShowPrefs((s) => !s)}
              >
                <Settings2 />
              </Button>
            </div>
          </div>

          {showPrefs ? (
            <div className="grid gap-3 p-4">
              <label className="flex items-center justify-between gap-3 text-[13px]">
                <span className="flex items-center gap-2">
                  {prefs.sound ? (
                    <Volume2 className="size-4 text-muted-foreground" />
                  ) : (
                    <VolumeX className="size-4 text-muted-foreground" />
                  )}
                  Play a sound for new notifications
                </span>
                <Switch
                  checked={prefs.sound}
                  onCheckedChange={(v) => {
                    savePrefs({ ...prefs, sound: v });
                    if (v) chime();
                  }}
                />
              </label>
              <div className="flex items-start justify-between gap-3 text-[13px]">
                <span className="flex items-start gap-2">
                  <BellRing className="mt-0.5 size-4 text-muted-foreground" />
                  <span>
                    Desktop notifications
                    <span className="block text-xs text-muted-foreground">
                      {desktopState === 'denied'
                        ? 'Blocked in your browser settings for this site.'
                        : desktopState === 'unsupported'
                          ? 'Not supported by this browser.'
                          : 'Pop-ups even when you’re in another tab (keep the portal open).'}
                    </span>
                  </span>
                </span>
                <Switch
                  disabled={desktopState === 'denied' || desktopState === 'unsupported'}
                  checked={prefs.desktop && desktopState === 'granted'}
                  onCheckedChange={async (v) => {
                    if (v && Notification.permission !== 'granted') {
                      const r = await Notification.requestPermission();
                      if (r !== 'granted') return toast.error('Desktop notifications were not allowed');
                    }
                    savePrefs({ ...prefs, desktop: v });
                  }}
                />
              </div>
              <p className="rounded-lg bg-muted/60 p-2.5 text-xs text-muted-foreground">
                Every new enquiry also goes to the business email in Site settings.
              </p>
              <Button variant="outline" size="sm" className="justify-self-start" onClick={() => setShowPrefs(false)}>
                Done
              </Button>
            </div>
          ) : (
            <>
              <div className="flex gap-1 border-b px-3 py-2" role="tablist" aria-label="Filter notifications">
                {(['all', 'unread'] as const).map((f) => (
                  <button
                    key={f}
                    role="tab"
                    aria-selected={filter === f}
                    onClick={() => setFilter(f)}
                    className={cn(
                      'h-7 rounded-md px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground',
                      filter === f && 'bg-accent text-foreground',
                    )}
                  >
                    {f === 'all' ? 'All' : `Unread${unread ? ` (${unread})` : ''}`}
                  </button>
                ))}
              </div>
              <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-1.5">
                {q.isPending ? (
                  <div className="grid gap-2 p-2">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <Skeleton key={i} className="h-14" />
                    ))}
                  </div>
                ) : q.error ? (
                  <p className="p-6 text-center text-[13px] text-muted-foreground">
                    Couldn’t load notifications. They’ll retry automatically.
                  </p>
                ) : items.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
                    <span className="grid size-10 place-items-center rounded-full bg-muted">
                      {filter === 'unread' ? (
                        <CheckCheck className="size-5 text-muted-foreground" />
                      ) : (
                        <Inbox className="size-5 text-muted-foreground" />
                      )}
                    </span>
                    <p className="text-[13px] font-medium">
                      {filter === 'unread' ? 'No unread notifications' : 'Nothing yet'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      New quote requests, call-backs, bookings and reviews from the website appear here.
                    </p>
                  </div>
                ) : (
                  <ul className="grid gap-0.5">
                    {items.map((n) => (
                      <Item key={n.id} n={n} onOpen={openItem} />
                    ))}
                  </ul>
                )}
              </div>
              <div className="flex items-center justify-between border-t px-4 py-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <MessageSquare className="size-3.5" /> Checks every 20 seconds
                </span>
                <button
                  type="button"
                  className="font-medium text-primary hover:underline"
                  onClick={() => openItem({ link: '/leads' } as AdminNotification)}
                >
                  All leads
                </button>
              </div>
            </>
          )}
        </P.Content>
      </P.Portal>
    </P.Root>
  );
}
