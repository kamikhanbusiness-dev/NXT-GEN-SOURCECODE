import { NativeSelect } from '@/components/ui/native-select';

/** Compact select used in table toolbars */
export function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange(v: string): void;
  options: { value: string; label: string }[];
}) {
  return (
    <NativeSelect
      aria-label={label}
      className="h-8 w-auto min-w-32 text-[12px] max-sm:flex-1"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">{label}: all</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </NativeSelect>
  );
}
