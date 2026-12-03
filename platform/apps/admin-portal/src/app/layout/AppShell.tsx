import * as React from 'react';
import { Outlet, useLocation } from 'react-router';
import { ExternalLink, LogOut, Menu, Moon, Search, Sun } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Hint } from '@/components/ui/tooltip';
import { PageLoader } from '@/components/common/Loaders';
import { useAuth } from '@/lib/auth';
import { ROLE_LABEL } from '@nxtgen/shared-types';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Sidebar } from './Sidebar';
import { Breadcrumbs } from './Breadcrumbs';
import { CommandPalette, openCommandPalette } from './CommandPalette';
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
  const { me, signOut, can } = useAuth();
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
  const scroller = React.useRef<HTMLDivElement>(null);

  // New screen: close the mobile menu and start at the top.
  React.useEffect(() => {
    setMobileOpen(false);
    scroller.current?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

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

  const siteUrl = import.meta.env.VITE_LANDING_URL ?? '#';
  const firstName = me?.fullName.split(' ')[0];

  return (
    <div className="flex min-h-dvh bg-background lg:h-dvh lg:overflow-hidden lg:bg-shell">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside
        className={cn(
          'sticky top-0 hidden h-dvh shrink-0 self-start overflow-hidden bg-sidebar transition-[width] duration-300 ease-[cubic-bezier(0.2,0.9,0.3,1)] lg:block',
          collapsed ? 'w-[60px]' : 'w-60',
        )}
      >
        <Sidebar collapsed={collapsed} onToggle={toggleCollapsed} />
      </aside>

      {/* Mobile / tablet sidebar */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" title="Navigation" className="bg-sidebar lg:hidden">
          <Sidebar onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      {/* Content panel: inset, rounded card on desktop; full-bleed on phones */}
      <div className="flex min-w-0 flex-1 flex-col lg:min-h-0 lg:py-2 lg:pr-2">
        <div
          ref={scroller}
          className="scrollbar-thin flex min-w-0 flex-1 flex-col bg-background lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:rounded-xl lg:border lg:shadow-card"
        >
          <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center gap-1.5 border-b bg-background/80 px-3 backdrop-blur-xl backdrop-saturate-150 sm:px-4 lg:px-6">
            <Button
              variant="ghost"
              size="icon-sm"
              className="-ml-1 lg:hidden"
              aria-label="Open menu"
              onClick={() => setMobileOpen(true)}
            >
              <Menu />
            </Button>
            <Breadcrumbs />
            <div className="ml-auto flex items-center gap-0.5">
              <Hint label="Search">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="lg:hidden"
                  aria-label="Search and jump to"
                  onClick={openCommandPalette}
                >
                  <Search />
                </Button>
              </Hint>
              <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
                <a href={siteUrl} target="_blank" rel="noreferrer">
                  <ExternalLink />
                  View site
                </a>
              </Button>
              {can('viewer') && <NotificationBell />}
              <Hint label={theme === 'dark' ? 'Light mode' : 'Dark mode'}>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={toggle}
                  aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                >
                  <span key={theme} className="grid animate-pop place-items-center">
                    {theme === 'dark' ? <Sun /> : <Moon />}
                  </span>
                </Button>
              </Hint>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="ml-1 flex items-center gap-2 rounded-full p-0.5 transition-colors hover:bg-accent data-[state=open]:bg-accent sm:pr-2.5"
                    aria-label="Account menu"
                  >
                    <Avatar className="size-6.5">
                      <AvatarFallback>{initials(me?.fullName)}</AvatarFallback>
                    </Avatar>
                    <span className="hidden text-[12.5px] font-medium sm:block">{firstName}</span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                  <DropdownMenuLabel className="flex items-center gap-2.5 px-2 py-2">
                    <Avatar className="size-8">
                      <AvatarFallback className="text-[11px]">{initials(me?.fullName)}</AvatarFallback>
                    </Avatar>
                    <span className="min-w-0">
                      <span className="block truncate text-[12.5px] font-medium text-foreground">{me?.fullName}</span>
                      <span className="block truncate text-[11px] font-normal text-muted-foreground">{me?.email}</span>
                    </span>
                  </DropdownMenuLabel>
                  <div className="px-2 pb-1.5">
                    <span className="inline-flex rounded-full border bg-muted px-2 py-px text-[10.5px] font-medium text-muted-foreground">
                      {me ? ROLE_LABEL[me.role] : ''}
                    </span>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={toggle}>
                    {theme === 'dark' ? <Sun /> : <Moon />}
                    {theme === 'dark' ? 'Light mode' : 'Dark mode'}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={openCommandPalette}>
                    <Search />
                    Search
                    <DropdownMenuShortcut>⌘K</DropdownMenuShortcut>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <a href={siteUrl} target="_blank" rel="noreferrer">
                      <ExternalLink />
                      View website
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => void signOut()}>
                    <LogOut />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>
          <main
            id="main"
            className="mx-auto w-full max-w-[1320px] flex-1 px-4 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:pt-7 lg:pb-10"
          >
            <React.Suspense fallback={<PageLoader />}>
              <div key={location.pathname} className="animate-fade-up">
                <Outlet />
              </div>
            </React.Suspense>
          </main>
        </div>
      </div>
      <CommandPalette />
    </div>
  );
}
