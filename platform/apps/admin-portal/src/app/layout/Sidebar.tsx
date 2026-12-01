import { Link, NavLink } from 'react-router';
import { ExternalLink, PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { NAV } from '../nav';
import { openCommandPalette } from './CommandPalette';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'relative grid size-8 shrink-0 place-items-center rounded-lg bg-[#0e1525] text-[13px] font-bold tracking-tight text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] dark:bg-white dark:text-[#0e1525]',
        className,
      )}
      aria-hidden
    >
      N
      <span className="absolute right-1 top-1 size-1.5 rounded-full bg-brand-red" />
    </span>
  );
}

export function Sidebar({
  collapsed = false,
  onToggle,
  onNavigate,
}: {
  collapsed?: boolean;
  onToggle?: () => void;
  onNavigate?: () => void;
}) {
  const { can } = useAuth();
  return (
    <nav aria-label="Main" className="flex h-full min-h-0 flex-col">
      <div className={cn('flex h-14 shrink-0 items-center gap-2.5 px-4', collapsed && 'justify-center px-0')}>
        <Link
          to="/"
          className="flex min-w-0 items-center gap-2.5 rounded-lg"
          onClick={onNavigate}
          aria-label="NXTGEN Admin home"
        >
          <BrandMark />
          {!collapsed && (
            <span className="min-w-0 leading-tight">
              <span className="block text-[14px] font-semibold tracking-tight text-foreground">NXTGEN</span>
              <span className="block text-[11px] text-muted-foreground">Admin portal</span>
            </span>
          )}
        </Link>
      </div>

      <div className={cn('px-3 pb-2', collapsed && 'px-2')}>
        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            openCommandPalette();
          }}
          className={cn(
            'flex h-8 w-full items-center gap-2 rounded-lg border bg-card px-2.5 text-[13px] text-muted-foreground shadow-card transition-colors hover:border-foreground/20 hover:text-foreground',
            collapsed && 'justify-center px-0',
          )}
          aria-label="Search and jump to (Command K)"
        >
          <Search className="size-3.5 shrink-0" />
          {!collapsed && (
            <>
              <span className="flex-1 text-left">Search…</span>
              <kbd className="rounded border bg-muted px-1 font-sans text-[10.5px] font-medium">
                {isMac ? '⌘' : 'Ctrl'} K
              </kbd>
            </>
          )}
        </button>
      </div>

      <div
        className={cn(
          'scrollbar-thin min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-3',
          collapsed && 'px-2',
        )}
      >
        {NAV.map((group) => {
          const items = group.items.filter((i) => !i.role || can(i.role));
          if (!items.length) return null;
          return (
            <div key={group.section}>
              {collapsed ? (
                <div className="mx-auto mb-2 h-px w-5 bg-sidebar-border" aria-hidden />
              ) : (
                <p className="px-2 pb-1 text-[11px] font-medium text-muted-foreground/80">{group.section}</p>
              )}
              <ul className="space-y-px">
                {items.map(({ to, label, icon: Icon }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      end={to === '/'}
                      onClick={onNavigate}
                      title={collapsed ? label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'group flex h-8 items-center gap-2.5 rounded-lg px-2 text-[13px] text-sidebar-foreground transition-colors hover:bg-sidebar-active hover:text-sidebar-active-foreground',
                          collapsed && 'justify-center px-0',
                          isActive && 'bg-sidebar-active font-medium text-sidebar-active-foreground',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon
                            className={cn(
                              'size-4 shrink-0 transition-colors',
                              isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground',
                            )}
                            aria-hidden
                          />
                          {!collapsed && <span className="truncate">{label}</span>}
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <div
        className={cn(
          'flex shrink-0 items-center gap-1 border-t border-sidebar-border p-3',
          collapsed && 'flex-col px-2',
        )}
      >
        <a
          href={import.meta.env.VITE_LANDING_URL ?? '#'}
          target="_blank"
          rel="noreferrer"
          className={cn(
            'flex h-8 flex-1 items-center gap-2 rounded-lg px-2 text-[13px] text-sidebar-foreground hover:bg-sidebar-active hover:text-sidebar-active-foreground',
            collapsed && 'w-full flex-none justify-center px-0',
          )}
          title="Open the website"
        >
          <ExternalLink className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          {!collapsed && 'View website'}
        </a>
        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-sidebar-active hover:text-foreground"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar ([)' : 'Collapse sidebar ([)'}
          >
            {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
          </button>
        )}
      </div>
    </nav>
  );
}
