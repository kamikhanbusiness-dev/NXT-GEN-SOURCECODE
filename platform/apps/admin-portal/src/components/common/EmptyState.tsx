import * as React from 'react';
import { Inbox } from 'lucide-react';

export function EmptyState({
  title,
  description,
  action,
  icon: Icon = Inbox,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ElementType;
}) {
  return (
    <div className="flex animate-fade-up flex-col items-center justify-center gap-1.5 px-6 py-14 text-center">
      <div className="relative mb-2">
        <div aria-hidden className="absolute -inset-3 rounded-full bg-primary/5 blur-md" />
        <div className="relative grid size-11 place-items-center rounded-xl border bg-card shadow-raised">
          <Icon className="size-5 text-muted-foreground" aria-hidden />
        </div>
      </div>
      <p className="text-[13.5px] font-medium">{title}</p>
      {description && <p className="max-w-sm text-[12.5px] text-muted-foreground">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
