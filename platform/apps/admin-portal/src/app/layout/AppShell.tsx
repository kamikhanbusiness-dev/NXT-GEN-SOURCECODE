import * as React from 'react';
import { Outlet, useLocation } from 'react-router';
import { ExternalLink, LogOut, Menu, Monitor, Moon, Sun, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/lib/theme';
import { cn, titleCase } from '@/lib/utils';
import { Sidebar } from './Sidebar';
import { Breadcrumbs } from './Breadcrumbs';
import { CommandPalette } from './CommandPalette';
import { NotificationBell } from './Notifications';

const COLLAPSE_KEY = 'nxtgen-sidebar-collapsed';

const initials = (name = '') =>
  name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

export function AppShell() {
  const { me, signOut } = useAuth();
  const { theme, toggle } = useTheme();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const location = useLocation();
  React.useEffect(() => setMobileOpen(false), [location.pathname]);

  const toggleCollapsed = React.useCallback(() => {
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
      } catch {
        /* private mode */
      }
      return !c;
    });
  }, []);

  // "[" toggles the sidebar (ignored while typing)
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key !== '[' || e.metaKey || e.ctrlKey || t.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(t.tagName))
        return;
      toggleCollapsed();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleCollapsed]);

  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>
      <aside
        className={cn(
          'sticky top-0 hidden h-dvh shrink-0 self-start overflow-hidden border-r border-sidebar-border bg-sidebar transition-[width] duration-200 lg:block',
          collapsed ? 'w-[60px]' : 'w-60',
        )}
      >
        <Sidebar collapsed={collapsed} onToggle={toggleCollapsed} />
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 animate-in bg-[rgb(9_12_18/0.45)]" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 animate-in border-r border-sidebar-border bg-sidebar shadow-pop">
            <Button
              variant="ghost"
              size="icon-sm"
              className="absolute right-3 top-3"
              aria-label="Close menu"
              onClick={() => setMobileOpen(false)}
            >
              <X />
            </Button>
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur-md backdrop-saturate-150 lg:px-6">
          <Button
            variant="ghost"
            size="icon-sm"
            className="lg:hidden"
            aria-label="Open menu"
            onClick={() => setMobileOpen(true)}
          >
            <Menu />
          </Button>
          <Breadcrumbs />
          <div className="ml-auto flex items-center gap-1">
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <a href={import.meta.env.VITE_LANDING_URL ?? '#'} target="_blank" rel="noreferrer">
                <ExternalLink />
                View site
              </a>
            </Button>
            <NotificationBell />
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={toggle}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? <Sun /> : <Moon />}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="ml-1 flex items-center gap-2 rounded-full p-0.5 pr-0.5 hover:bg-accent sm:pr-2.5"
                  aria-label="Account menu"
                >
                  <span className="grid size-7 place-items-center rounded-full bg-gradient-to-br from-primary to-[#0e4f8a] text-[11px] font-semibold text-white">
                    {initials(me?.fullName)}
                  </span>
                  <span className="hidden text-[13px] font-medium sm:block">{me?.fullName.split(' ')[0]}</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="px-2 py-2">
                  <span className="block truncate text-[13px] font-medium text-foreground">{me?.fullName}</span>
                  <span className="block truncate text-xs font-normal text-muted-foreground">{me?.email}</span>
                  <span className="mt-1.5 inline-flex rounded-md border bg-muted px-1.5 text-[11px] font-medium text-muted-foreground">
                    {titleCase(me?.role ?? '')}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={toggle}>
                  {theme === 'dark' ? <Sun /> : <Monitor />}
                  {theme === 'dark' ? 'Light mode' : 'Dark mode'}
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <a href={import.meta.env.VITE_LANDING_URL ?? '#'} target="_blank" rel="noreferrer">
                    <ExternalLink />
                    View website
                  </a>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => void signOut()}>
                  <LogOut />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
      <CommandPalette />
    </div>
  );
}
