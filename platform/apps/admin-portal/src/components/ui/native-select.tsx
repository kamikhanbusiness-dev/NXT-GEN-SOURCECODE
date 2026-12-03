/**
 * Styled dropdown with the API of a native <select> (value / onChange(e) / <option> children), built on
 * Radix Select so the open list matches the portal instead of the operating system's menu.
 * Keyboard, type-ahead and screen readers work as with a native select. Controlled only: with
 * react-hook-form use <Controller>, not register().
 */
import * as React from 'react';
import { Select as S } from 'radix-ui';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { field } from './input-styles';

/** Radix reserves "" for "no value", so an <option value=""> is mapped to this. */
const EMPTY = '__empty__';

interface Opt {
  value: string;
  label: React.ReactNode;
  text: string;
  disabled?: boolean;
}

function collect(children: React.ReactNode, out: Opt[] = []): Opt[] {
  React.Children.forEach(children, (c) => {
    if (!React.isValidElement(c)) return;
    const props = c.props as { value?: string | number; children?: React.ReactNode; disabled?: boolean };
    if (c.type === React.Fragment) collect(props.children, out);
    else if (c.type === 'option') {
      const label = props.children;
      const text = React.Children.toArray(label).join('');
      out.push({ value: String(props.value ?? text), label, text, disabled: props.disabled });
    }
  });
  return out;
}

type Props = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value'> & {
  value?: string | number | readonly string[];
  onChange?: (e: { target: { value: string; name?: string }; currentTarget: { value: string } }) => void;
};

export const NativeSelect = React.forwardRef<HTMLButtonElement, Props>(
  ({ className, children, value, defaultValue, onChange, onBlur, disabled, id, name, required, ...rest }, ref) => {
    const options = collect(children);
    const [inner, setInner] = React.useState(String(defaultValue ?? options[0]?.value ?? ''));
    const current = value === undefined ? inner : String(value);
    const selected = options.find((o) => o.value === current);
    const toRadix = (v: string) => (v === '' ? EMPTY : v);
    const fromRadix = (v: string) => (v === EMPTY ? '' : v);

    return (
      <S.Root
        value={toRadix(current)}
        disabled={disabled}
        name={name}
        required={required}
        onValueChange={(v) => {
          const next = fromRadix(v);
          if (value === undefined) setInner(next);
          onChange?.({ target: { value: next, name }, currentTarget: { value: next } });
        }}
      >
        <S.Trigger
          ref={ref}
          id={id}
          aria-label={rest['aria-label']}
          aria-invalid={rest['aria-invalid']}
          aria-describedby={rest['aria-describedby']}
          title={rest.title}
          onBlur={onBlur as unknown as React.FocusEventHandler<HTMLButtonElement>}
          className={cn(
            field,
            'group h-8.5 items-center justify-between gap-2 py-1 pr-2.5 text-left data-[placeholder]:text-muted-foreground data-[state=open]:border-ring data-[state=open]:ring-3 data-[state=open]:ring-ring/20 [&>span]:min-w-0 [&>span]:truncate',
            className,
          )}
        >
          <S.Value>{selected?.label ?? <span className="text-muted-foreground">Select…</span>}</S.Value>
          <S.Icon asChild>
            <ChevronDown
              className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180"
              aria-hidden
            />
          </S.Icon>
        </S.Trigger>
        <S.Portal>
          <S.Content
            position="popper"
            sideOffset={4}
            collisionPadding={8}
            className="z-[60] max-h-[min(320px,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] animate-pop overflow-hidden data-[state=closed]:animate-pop-out rounded-xl border bg-popover text-popover-foreground shadow-pop"
          >
            <S.Viewport className="scrollbar-thin max-h-[inherit] overflow-y-auto p-1">
              {options.map((o) => (
                <S.Item
                  key={o.value}
                  value={toRadix(o.value)}
                  disabled={o.disabled}
                  textValue={o.text}
                  className="relative flex cursor-default select-none items-center rounded-md py-1.5 pl-2 pr-8 text-[12.5px] transition-colors outline-none data-[disabled]:opacity-50 data-[highlighted]:bg-accent data-[state=checked]:font-medium"
                >
                  <S.ItemText>{o.label}</S.ItemText>
                  <S.ItemIndicator className="absolute right-2 inline-flex">
                    <Check className="size-3.5 text-primary" />
                  </S.ItemIndicator>
                </S.Item>
              ))}
            </S.Viewport>
          </S.Content>
        </S.Portal>
      </S.Root>
    );
  },
);

NativeSelect.displayName = 'NativeSelect';
