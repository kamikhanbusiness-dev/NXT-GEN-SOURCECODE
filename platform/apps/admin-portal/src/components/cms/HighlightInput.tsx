/**
 * Headline with highlighted words, without special characters: type the text, then tap the words
 * that should appear in the brand red. Stored as the website expects (“Your Instant *Air Con* Quote”).
 */
import * as React from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

type Word = { text: string; on: boolean };

/** "Your *Air Con* Quote" → words with highlight flags */
export function parseEmphasis(stored: string): Word[] {
  const out: Word[] = [];
  stored.split(/(\*[^*]+\*)/g).forEach((seg) => {
    const on = seg.length > 2 && seg.startsWith('*') && seg.endsWith('*');
    (on ? seg.slice(1, -1) : seg)
      .split(/\s+/)
      .filter(Boolean)
      .forEach((text) => out.push({ text, on }));
  });
  return out;
}

/** Words → stored string, grouping neighbouring highlighted words into one *run* */
export function serializeEmphasis(words: Word[]): string {
  const parts: string[] = [];
  let run: string[] = [];
  const flush = () => {
    if (run.length) parts.push(`*${run.join(' ')}*`);
    run = [];
  };
  for (const w of words) {
    if (w.on) run.push(w.text);
    else {
      flush();
      parts.push(w.text);
    }
  }
  flush();
  return parts.join(' ');
}

export function HighlightInput({
  value,
  onChange,
  label,
  max,
  error,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  max?: number;
  error?: string;
}) {
  const id = React.useId();
  const words = parseEmphasis(value);
  const plain = words.map((w) => w.text).join(' ');
  const [draft, setDraft] = React.useState(plain);
  React.useEffect(() => setDraft(plain), [plain]);

  const onType = (text: string) => {
    setDraft(text);
    // Keep highlights on words that are still there (matched in order).
    const lit = words.filter((w) => w.on).map((w) => w.text.toLowerCase());
    const next = text
      .split(/\s+/)
      .filter(Boolean)
      .map((t) => {
        const i = lit.indexOf(t.toLowerCase());
        if (i >= 0) lit.splice(i, 1);
        return { text: t.replace(/\*/g, ''), on: i >= 0 };
      });
    onChange(serializeEmphasis(next));
  };

  return (
    <div className="grid content-start gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[13px] font-medium">
          {label}
        </label>
        {max && (
          <span
            className={cn(
              'text-[11px] tabular-nums',
              plain.length > max ? 'text-destructive' : 'text-muted-foreground',
            )}
          >
            {plain.length}/{max}
          </span>
        )}
      </div>
      <Input id={id} value={draft} onChange={(e) => onType(e.target.value)} aria-invalid={!!error} />
      {words.length > 0 && (
        <div className="rounded-lg border border-dashed bg-muted/30 p-2">
          <p className="mb-1.5 text-xs text-muted-foreground">Tap words to show them in red:</p>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Highlight words">
            {words.map((w, i) => (
              <button
                key={`${w.text}-${i}`}
                type="button"
                aria-pressed={w.on}
                onClick={() => onChange(serializeEmphasis(words.map((x, j) => (j === i ? { ...x, on: !x.on } : x))))}
                className={cn(
                  'h-7 rounded-md border px-2 font-[Montserrat,Inter,sans-serif] text-[13px] font-bold transition-colors',
                  w.on
                    ? 'border-[#c8363a] bg-[#c8363a]/10 text-[#c8363a]'
                    : 'bg-card text-foreground hover:border-foreground/30',
                )}
              >
                {w.text}
              </button>
            ))}
          </div>
        </div>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
