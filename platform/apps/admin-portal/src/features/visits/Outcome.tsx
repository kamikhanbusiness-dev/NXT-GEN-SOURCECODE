import * as React from 'react';
import { Trophy } from 'lucide-react';
import {
  formatMoney,
  LOST_REASON_LABEL,
  LOST_REASONS,
  MAX_JOB_VALUE_PENCE,
  VISIT_OUTCOME_LABEL,
  VISIT_OUTCOMES,
  type LostReason,
  type VisitOutcome,
} from '@nxtgen/shared-types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { FormRow } from '@/components/common/FormRow';
import { dateTime } from '@/lib/utils';
import type { Visit } from './api';

const TONE: Record<VisitOutcome, 'success' | 'danger' | 'warning'> = {
  won: 'success',
  lost: 'danger',
  no_decision: 'warning',
};

/** Filter options for done visits. */
export const OUTCOME_FILTER_OPTIONS = [
  ...VISIT_OUTCOMES.map((o) => ({ value: o, label: VISIT_OUTCOME_LABEL[o] })),
  { value: 'none', label: 'Not recorded yet' },
];

/** Won / Lost / Waiting badge; "Outcome?" when a done visit has none yet. */
export function OutcomeBadge({ visit }: { visit: Pick<Visit, 'status' | 'outcome'> }) {
  if (visit.status !== 'done') return null;
  if (!visit.outcome)
    return (
      <Badge tone="outline" className="text-muted-foreground">
        Outcome?
      </Badge>
    );
  return <Badge tone={TONE[visit.outcome]}>{VISIT_OUTCOME_LABEL[visit.outcome]}</Badge>;
}

/** The detail beside the badge: the price when won, the reason when lost. */
export function outcomeDetail(v: Pick<Visit, 'outcome' | 'jobValuePence' | 'lostReason'>): string {
  if (v.outcome === 'won') return formatMoney(v.jobValuePence ?? 0);
  if (v.outcome === 'lost' && v.lostReason) return LOST_REASON_LABEL[v.lostReason];
  return '';
}

/** One line: "Won · £4,200" / "Lost · Price too high". */
export function outcomeSummary(v: Pick<Visit, 'outcome' | 'jobValuePence' | 'lostReason'>): string {
  if (!v.outcome) return 'Not recorded yet';
  if (v.outcome === 'won') return `Won · ${formatMoney(v.jobValuePence ?? 0)}`;
  if (v.outcome === 'lost') return `Lost · ${v.lostReason ? LOST_REASON_LABEL[v.lostReason] : ''}`;
  return VISIT_OUTCOME_LABEL[v.outcome];
}

/** Visit page (Owner, done visit): what the customer decided, and a button to record or change it. */
export function OutcomeCard({
  visit,
  pending,
  onSave,
}: {
  visit: Visit;
  pending: boolean;
  onSave: (body: OutcomeBody, done: () => void) => void;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <Card className={visit.outcome === 'won' ? 'border-success/25' : undefined}>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <Trophy className="size-4 text-muted-foreground" />
          Outcome
        </CardTitle>
        <OutcomeBadge visit={visit} />
      </CardHeader>
      <CardContent className="grid gap-2 text-sm">
        {visit.outcome ? (
          <>
            <p className="font-medium">{outcomeSummary(visit)}</p>
            {visit.outcomeNote && <p className="whitespace-pre-line text-muted-foreground">{visit.outcomeNote}</p>}
            {visit.outcomeAt && (
              <p className="text-xs text-muted-foreground">Updated {dateTime(visit.outcomeAt as unknown as string)}</p>
            )}
          </>
        ) : (
          <p className="text-muted-foreground">
            Did the customer go ahead? Recording it shows which enquiries turn into paid work in the Sales report.
          </p>
        )}
        <Button
          variant={visit.outcome ? 'outline' : 'default'}
          className="mt-1 justify-self-start"
          onClick={() => setOpen(true)}
        >
          {visit.outcome ? 'Change outcome' : 'Record outcome'}
        </Button>
      </CardContent>
      <OutcomeDialog
        open={open}
        onOpenChange={setOpen}
        visit={visit}
        pending={pending}
        onSubmit={(body) => onSave(body, () => setOpen(false))}
      />
    </Card>
  );
}

export interface OutcomeBody {
  version: number;
  outcome: VisitOutcome | null;
  jobValuePence?: number;
  lostReason?: LostReason;
  note?: string;
}

/** "4,200" / "£4200.50" → pence; undefined when it isn't a valid amount. */
export function parsePounds(text: string): number | undefined {
  const t = text.replace(/[£,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return undefined;
  const pence = Math.round(Number(t) * 100);
  return pence <= MAX_JOB_VALUE_PENCE ? pence : undefined;
}

function OutcomeDialog({
  open,
  onOpenChange,
  visit,
  pending,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  visit: Visit;
  pending: boolean;
  onSubmit: (body: OutcomeBody) => void;
}) {
  const initial = React.useMemo(
    () => ({
      outcome: (visit.outcome ?? 'won') as VisitOutcome,
      value: visit.jobValuePence != null ? (visit.jobValuePence / 100).toFixed(2).replace(/\.00$/, '') : '',
      reason: (visit.lostReason ?? '') as LostReason | '',
      note: visit.outcomeNote ?? '',
    }),
    [visit],
  );
  const [f, setF] = React.useState(initial);
  const [errors, setErrors] = React.useState<{ value?: string; reason?: string }>({});
  React.useEffect(() => {
    if (open) {
      setF(initial);
      setErrors({});
    }
  }, [open, initial]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const pence = f.outcome === 'won' ? parsePounds(f.value) : undefined;
    const next: typeof errors = {};
    if (f.outcome === 'won' && pence === undefined) next.value = 'Enter the agreed price, e.g. 2450';
    if (f.outcome === 'lost' && !f.reason) next.reason = 'Pick the main reason';
    setErrors(next);
    if (next.value || next.reason) return;
    onSubmit({
      version: visit.version,
      outcome: f.outcome,
      jobValuePence: pence,
      lostReason: f.outcome === 'lost' ? (f.reason as LostReason) : undefined,
      note: f.note.trim(),
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="What did the customer decide?"
        description="You can change this later, for example from “Waiting on customer” to “Won”."
      >
        <form className="mt-4 grid gap-4" onSubmit={submit} noValidate>
          <div role="radiogroup" aria-label="Outcome" className="grid grid-cols-3 gap-2">
            {VISIT_OUTCOMES.map((o) => (
              <Button
                key={o}
                type="button"
                role="radio"
                aria-checked={f.outcome === o}
                variant={f.outcome === o ? 'default' : 'outline'}
                onClick={() => setF((p) => ({ ...p, outcome: o }))}
              >
                {VISIT_OUTCOME_LABEL[o]}
              </Button>
            ))}
          </div>
          {f.outcome === 'won' && (
            <FormRow
              label="Agreed price (£)"
              htmlFor="oc-value"
              error={errors.value}
              hint="The price the customer accepted, including VAT if you charge it."
            >
              <Input
                id="oc-value"
                inputMode="decimal"
                autoComplete="off"
                placeholder="2450"
                value={f.value}
                onChange={(e) => setF((p) => ({ ...p, value: e.target.value }))}
              />
            </FormRow>
          )}
          {f.outcome === 'lost' && (
            <FormRow label="Main reason" htmlFor="oc-reason" error={errors.reason}>
              <NativeSelect
                id="oc-reason"
                value={f.reason}
                onChange={(e) => setF((p) => ({ ...p, reason: e.target.value as LostReason }))}
              >
                <option value="">Choose…</option>
                {LOST_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {LOST_REASON_LABEL[r]}
                  </option>
                ))}
              </NativeSelect>
            </FormRow>
          )}
          <FormRow label="Note (optional)" htmlFor="oc-note">
            <Textarea
              id="oc-note"
              rows={2}
              maxLength={1000}
              value={f.note}
              onChange={(e) => setF((p) => ({ ...p, note: e.target.value }))}
            />
          </FormRow>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
