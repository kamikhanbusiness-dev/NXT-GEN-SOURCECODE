import * as React from 'react';
import { cn } from '@/lib/utils';

export function FieldError({ message, id }: { message?: string; id?: string }) {
  return message ? (
    <p id={id} role="alert" className="animate-in text-[11.5px] text-destructive">
      {message}
    </p>
  ) : null;
}

export function FormRow({
  label,
  htmlFor,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('grid content-start gap-1.5', className)}>
      <label htmlFor={htmlFor} className="text-[12.5px] font-medium">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-[11.5px] leading-snug text-muted-foreground">{hint}</p>}
      <FieldError id={`${htmlFor}-error`} message={error} />
    </div>
  );
}
