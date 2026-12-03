import * as React from 'react';
import { Link } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

export function PageHeader({
  title,
  description,
  actions,
  back,
  meta,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  /** Link shown above the title, e.g. { to: '/pages', label: 'All pages' } */
  back?: { to: string; label: string };
  /** Small status line under the title (badges, timestamps) */
  meta?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        {back && (
          <Link
            to={back.to}
            className="group mb-2 inline-flex items-center gap-1 rounded text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" aria-hidden />
            {back.label}
          </Link>
        )}
        <h1 className="text-[19px] leading-tight font-semibold tracking-[-0.025em] text-balance sm:truncate sm:text-xl">
          {title}
        </h1>
        {description && (
          <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-muted-foreground">{description}</p>
        )}
        {meta && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11.5px] text-muted-foreground">{meta}</div>
        )}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 max-sm:[&>*]:flex-1 max-sm:[&>*]:justify-center">
          {actions}
        </div>
      )}
    </div>
  );
}
