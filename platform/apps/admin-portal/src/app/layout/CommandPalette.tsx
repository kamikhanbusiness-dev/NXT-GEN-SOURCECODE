/**
 * ⌘K / Ctrl K: jump to any screen or run a quick action. Keyboard-first (↑ ↓ Enter Esc),
 * matches labels, sections and keywords; respects the user's role like the sidebar does.
 */
import * as React from 'react';
import { useNavigate } from 'react-router';
import { Dialog as D } from 'radix-ui';
import { CornerDownLeft, ExternalLink, FilePlus2, LogOut, Moon, PenLine, Search, Sun, Upload } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { BrandMark } from '@/components/brand/Logo';
import { Kbd } from '@/components/ui/kbd';
import { NAV } from '../nav';
import { CMS_ENABLED } from '../features';

const OPEN_EVENT = 'nxtgen:command-palette';
export const openCommandPalette = () => window.dispatchEvent(new Event(OPEN_EVENT));

interface Command {
  id: string;
  label: string;
  group: string;
  icon: React.ElementType;
  keywords?: string;
  run: () => void;
}

export function CommandPalette() {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [active, setActive] = React.useState(0);
  const navigate = useNavigate();
  const { can, signOut } = useAuth();
  const { theme, toggle } = useTheme();
  const listRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);

  React.useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
    }
  }, [open]);

  const commands = React.useMemo<Command[]>(() => {
    const go = (to: string) => () => navigate(to);
    const pages: Command[] = NAV.flatMap((g) =>
      g.items
        .filter((i) => can(i.role ?? 'viewer'))
        .map((i) => ({
          id: `nav:${i.to}`,
          label: i.label,
          group: 'Go to',
          icon: i.icon,
          keywords: `${g.section} ${i.keywords ?? ''}`,
          run: go(i.to),
        })),
    );
    const actions: Command[] = [
      ...(CMS_ENABLED && can('editor')
        ? [
            {
              id: 'new-page',
              label: 'New page',
              group: 'Create',
              icon: FilePlus2,
              keywords: 'add create landing',
              run: go('/pages?new=1'),
            },
            {
              id: 'new-post',
              label: 'New blog post',
              group: 'Create',
              icon: PenLine,
              keywords: 'article write',
              run: go('/posts/new'),
            },
            {
              id: 'upload',
              label: 'Upload images',
              group: 'Create',
              icon: Upload,
              keywords: 'media photo',
              run: go('/media?upload=1'),
            },
          ]
        : []),
      {
        id: 'site',
        label: 'Open the website',
        group: 'General',
        icon: ExternalLink,
        keywords: 'view live landing',
        run: () => window.open(import.meta.env.VITE_LANDING_URL ?? '/', '_blank', 'noopener'),
      },
      {
        id: 'theme',
        label: theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode',
        group: 'General',
        icon: theme === 'dark' ? Sun : Moon,
        keywords: 'theme appearance',
        run: toggle,
      },
      {
        id: 'signout',
        label: 'Sign out',
        group: 'General',
        icon: LogOut,
        keywords: 'logout',
        run: () => void signOut(),
      },
    ];
    return [...pages, ...actions];
  }, [can, navigate, signOut, theme, toggle]);

  const results = React.useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return commands;
    return commands
      .map((c) => {
        const label = c.label.toLowerCase();
        const hay = `${label} ${c.group} ${c.keywords ?? ''}`.toLowerCase();
        if (!words.every((w) => hay.includes(w))) return null;
        const score = label.startsWith(words[0]!) ? 0 : label.includes(words[0]!) ? 1 : 2;
        return { c, score };
      })
      .filter((x): x is { c: Command; score: number } => !!x)
      .sort((a, b) => a.score - b.score)
      .map((x) => x.c);
  }, [commands, query]);

  React.useEffect(() => setActive(0), [query]);
  React.useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const run = (c: Command | undefined) => {
    if (!c) return;
    setOpen(false);
    c.run();
  };

  const groups = results.reduce<Record<string, { c: Command; i: number }[]>>((acc, c, i) => {
    (acc[c.group] ??= []).push({ c, i });
    return acc;
  }, {});

  return (
    <D.Root open={open} onOpenChange={setOpen}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 animate-in bg-overlay backdrop-blur-[3px] data-[state=closed]:animate-out" />
        <D.Content
          className="fixed left-1/2 top-3 z-50 w-[calc(100%-1.5rem)] max-w-xl -translate-x-1/2 animate-pop overflow-hidden rounded-2xl border bg-popover shadow-pop outline-none data-[state=closed]:animate-pop-out sm:top-[14vh]"
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, results.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              run(results[active]);
            }
          }}
        >
          <D.Title className="sr-only">Search and jump to</D.Title>
          <D.Description className="sr-only">
            Type to find a screen or action, use the arrow keys and press Enter.
          </D.Description>
          <div className="flex items-center gap-2.5 border-b px-4">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search screens and actions…"
              className="h-12 flex-1 bg-transparent text-[14px] outline-none placeholder:text-muted-foreground/70"
              role="combobox"
              aria-expanded
              aria-controls="command-results"
              aria-activedescendant={results[active] ? `cmd-${results[active]!.id}` : undefined}
            />
            <Kbd className="hidden sm:inline-flex">Esc</Kbd>
          </div>
          <div
            ref={listRef}
            id="command-results"
            role="listbox"
            className="scrollbar-thin max-h-[min(420px,60vh)] overflow-y-auto p-2"
          >
            {results.length === 0 && (
              <p className="animate-in px-3 py-10 text-center text-[12.5px] text-muted-foreground">
                Nothing matches “{query}”.
              </p>
            )}
            {Object.entries(groups).map(([group, items]) => (
              <div key={group} className="pb-1">
                <p className="px-2.5 pt-2 pb-1 text-[10.5px] font-semibold tracking-[0.08em] text-muted-foreground/80 uppercase">
                  {group}
                </p>
                {items.map(({ c, i }) => (
                  <div
                    key={c.id}
                    id={`cmd-${c.id}`}
                    role="option"
                    aria-selected={i === active}
                    data-index={i}
                    onMouseMove={() => setActive(i)}
                    onClick={() => run(c)}
                    className={cn(
                      'flex h-9 cursor-pointer items-center gap-3 rounded-lg px-2.5 text-[13px] transition-colors duration-100',
                      i === active ? 'bg-accent text-foreground' : 'text-foreground/90',
                    )}
                  >
                    <span
                      className={cn(
                        'grid size-6 shrink-0 place-items-center rounded-md border transition-colors',
                        i === active ? 'border-primary/20 bg-primary/10 text-primary' : 'bg-card text-muted-foreground',
                      )}
                    >
                      <c.icon className="size-3.5" aria-hidden />
                    </span>
                    <span className="flex-1 truncate">{c.label}</span>
                    {i === active && <CornerDownLeft className="size-3.5 text-muted-foreground" aria-hidden />}
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div className="hidden items-center gap-4 border-t bg-muted/40 px-4 py-2 text-[11px] text-muted-foreground sm:flex">
            <span className="flex items-center gap-1">
              <Kbd>↑</Kbd>
              <Kbd>↓</Kbd> to move
            </span>
            <span className="flex items-center gap-1">
              <Kbd>↵</Kbd> to open
            </span>
            <span className="ml-auto flex items-center gap-1.5">
              <BrandMark className="size-4 rounded" />
              NXTGEN Admin
            </span>
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
