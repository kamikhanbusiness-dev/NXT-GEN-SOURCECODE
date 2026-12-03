import { Link, useMatches } from 'react-router';
import { ChevronRight } from 'lucide-react';

/** Breadcrumbs from route `handle.crumb`. */
export function Breadcrumbs() {
  const matches = useMatches() as { pathname: string; handle?: { crumb?: string } }[];
  const crumbs = matches.filter((m) => m.handle?.crumb);
  if (!crumbs.length) return null;
  return (
    <nav aria-label="Breadcrumb" className="min-w-0 text-[13px] text-muted-foreground">
      <ol className="flex min-w-0 items-center gap-1">
        {crumbs.map((m, i) => {
          const last = i === crumbs.length - 1;
          return (
            <li
              key={m.pathname}
              className={last ? 'flex min-w-0 items-center gap-1' : 'hidden items-center gap-1 md:flex'}
            >
              {i > 0 && <ChevronRight className="hidden size-3.5 shrink-0 opacity-60 md:block" aria-hidden />}
              {last ? (
                <span aria-current="page" className="truncate font-medium text-foreground">
                  {m.handle!.crumb}
                </span>
              ) : (
                <Link to={m.pathname} className="rounded px-0.5 hover:text-foreground">
                  {m.handle!.crumb}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
