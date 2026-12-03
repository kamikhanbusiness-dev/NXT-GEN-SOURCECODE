import { Link, NavLink } from 'react-router';
import { ExternalLink, PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react';
import { BrandMark, Logo } from '@/components/brand/Logo';
import { Kbd } from '@/components/ui/kbd';
import { Hint } from '@/components/ui/tooltip';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { NAV } from '../nav';
import { openCommandPalette } from './CommandPalette';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

export { BrandMark };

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
      {/* Brand */}
      <div className={cn('flex h-14 shrink-0 items-center px-4', collapsed && 'justify-center px-0')}>
        <Link
          to="/"
          className="flex min-w-0 items-center rounded-lg transition-opacity hover:opacity-85"
          onClick={onNavigate}
          aria-label="NXTGEN Admin home"
        >
          {collapsed ? <BrandMark /> : <Logo />}
        </Link>
      </div>

      {/* Search / command palette */}
      <div className={cn('px-3 pb-1', collapsed && 'px-2.5')}>
        <Hint label={collapsed ? `Search (${isMac ? '⌘' : 'Ctrl'} K)` : undefined} side="right">
          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              openCommandPalette();
            }}
            className={cn(
              'group flex h-8 w-full items-center gap-2 rounded-lg border border-sidebar-border bg-card/70 px-2.5 text-[12.5px] text-muted-foreground shadow-card transition-all duration-150 hover:border-foreground/15 hover:bg-card hover:text-foreground',
              collapsed && 'justify-center px-0',
            )}
            aria-label="Search and jump to (Command K)"
          >
            <Search className="size-3.5 shrink-0 transition-transform group-hover:scale-110" />
            {!collapsed && (
              <>
                <span className="flex-1 text-left">Search…</span>
                <Kbd>{isMac ? '⌘' : 'Ctrl'} K</Kbd>
              </>
            )}
          </button>
        </Hint>
      </div>

      {/* Navigation */}
      <div
        className={cn(
          'scrollbar-hover min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3 py-3',
          collapsed && 'px-2.5',
        )}
      >
        {NAV.map((group) => {
          const items = group.items.filter((i) => can(i.role ?? 'viewer'));
          if (!items.length) return null;
          return (
            <div key={group.section}>
              {collapsed ? (
                <div className="mx-auto mb-2 h-px w-5 bg-sidebar-border" aria-hidden />
              ) : (
                <p className="px-2 pb-1 text-[10.5px] font-semibold tracking-[0.08em] text-muted-foreground/70 uppercase">
                  {group.section}
                </p>
              )}
              <ul className="space-y-0.5">
                {items.map(({ to, label, icon: Icon }) => (
                  <li key={to}>
                    <Hint label={collapsed ? label : undefined} side="right">
                      <NavLink
                        to={to}
                        end={to === '/'}
                        onClick={onNavigate}
                        aria-label={collapsed ? label : undefined}
                        className={({ isActive }) =>
                          cn(
                            'group relative flex h-8 items-center gap-2.5 rounded-lg px-2 text-[12.5px] text-sidebar-foreground transition-[background-color,color,box-shadow] duration-150 hover:bg-foreground/[0.04] hover:text-sidebar-active-foreground',
                            collapsed && 'justify-center px-0',
                            isActive &&
                              'bg-sidebar-active font-medium text-sidebar-active-foreground shadow-[0_1px_2px_rgb(15_23_42/0.06),0_0_0_1px_rgb(15_23_42/0.04)] hover:bg-sidebar-active dark:shadow-[0_0_0_1px_rgb(255_255_255/0.05)]',
                          )
                        }
                      >
                        {({ isActive }) => (
                          <>
                            {isActive && !collapsed && (
                              <span
                                aria-hidden
                                className="absolute top-1/2 -left-3 h-4 w-[3px] -translate-y-1/2 animate-in rounded-r-full bg-primary"
                              />
                            )}
                            <Icon
                              className={cn(
                                'size-4 shrink-0 transition-[color,transform] duration-150 group-hover:scale-105',
                                isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground',
                              )}
                              strokeWidth={isActive ? 2.1 : 1.8}
                              aria-hidden
                            />
                            {!collapsed && <span className="truncate">{label}</span>}
                          </>
                        )}
                      </NavLink>
                    </Hint>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div
        className={cn(
          'flex shrink-0 items-center gap-1 border-t border-sidebar-border p-3',
          collapsed && 'flex-col px-2.5',
        )}
      >
        <Hint label={collapsed ? 'Open the website' : undefined} side="right">
          <a
            href={import.meta.env.VITE_LANDING_URL ?? '#'}
            target="_blank"
            rel="noreferrer"
            className={cn(
              'group flex h-8 flex-1 items-center gap-2 rounded-lg px-2 text-[12.5px] text-sidebar-foreground transition-colors hover:bg-foreground/[0.04] hover:text-sidebar-active-foreground',
              collapsed && 'w-full flex-none justify-center px-0',
            )}
            aria-label={collapsed ? 'Open the website' : undefined}
          >
            <ExternalLink className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden />
            {!collapsed && 'View website'}
          </a>
        </Hint>
        {onToggle && (
          <Hint label={collapsed ? 'Expand sidebar  [' : 'Collapse sidebar  ['} side="right">
            <button
              type="button"
              onClick={onToggle}
              className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/[0.04] hover:text-foreground"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
            </button>
          </Hint>
        )}
      </div>
    </nav>
  );
}
