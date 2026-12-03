/**
 * Sticky "on this page" menu for long editors. Highlights the section in view (scroll spy) and
 * smooth-scrolls to a section on click. Works with the shell's scrolling content panel.
 */
import * as React from 'react';
import { cn } from '@/lib/utils';

export function SectionNav({
  items,
  className,
}: {
  items: readonly (readonly [id: string, label: string])[];
  className?: string;
}) {
  const [active, setActive] = React.useState(items[0]?.[0]);
  const clicked = React.useRef<string | null>(null);

  React.useEffect(() => {
    // Current section = the last one whose top has scrolled past just below the sticky header.
    // The content panel scrolls (not the window), so listen to scrolls anywhere in capture phase.
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (clicked.current) return;
        let current = items[0]?.[0];
        for (const [id] of items) {
          const el = document.getElementById(id);
          if (el && el.getBoundingClientRect().top <= 140) current = id;
        }
        setActive(current);
      });
    };
    update();
    document.addEventListener('scroll', update, { capture: true, passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('scroll', update, { capture: true });
      window.removeEventListener('resize', update);
    };
  }, [items]);

  return (
    <nav aria-label="Sections" className={cn('scrollbar-thin overflow-y-auto overscroll-contain', className)}>
      <p className="mb-2 pl-3 text-[10.5px] font-semibold tracking-[0.08em] text-muted-foreground/70 uppercase">
        On this page
      </p>
      <ul className="relative grid gap-px border-l">
        {items.map(([id, label]) => {
          const on = id === active;
          return (
            <li key={id}>
              <a
                href={`#${id}`}
                aria-current={on ? 'location' : undefined}
                onClick={(ev) => {
                  ev.preventDefault();
                  setActive(id);
                  clicked.current = id;
                  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  window.setTimeout(() => (clicked.current = null), 900);
                }}
                className={cn(
                  '-ml-px block border-l-2 py-1 pr-2 pl-3 text-[12.5px] transition-colors duration-150',
                  on
                    ? 'border-primary font-medium text-foreground'
                    : 'border-transparent text-muted-foreground hover:border-foreground/25 hover:text-foreground',
                )}
              >
                {label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
