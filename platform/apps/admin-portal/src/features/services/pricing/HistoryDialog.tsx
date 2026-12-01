import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { ErrorState } from '@/components/common/ErrorState';
import { dateOnly, dateTime, money } from '@/lib/utils';
import { usePriceHistory, type Tier } from '../api';

export function HistoryDialog({ tier, onClose }: { tier: Tier | null; onClose(): void }) {
  const q = usePriceHistory(tier?.id ?? null);
  return (
    <Dialog open={!!tier} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`Price history: ${tier?.name ?? ''}`} className="max-w-xl">
        {q.isPending ? (
          <Skeleton className="h-32" />
        ) : q.error ? (
          <ErrorState error={q.error} />
        ) : (
          <Table>
            <THead>
              <TR>
                <TH>Changed</TH>
                <TH>From</TH>
                <TH>To</TH>
                <TH>Effective</TH>
              </TR>
            </THead>
            <TBody>
              {q.data!.map((h, i) => (
                <TR key={i}>
                  <TD>{dateTime(h.changedAt)}</TD>
                  <TD>{money(h.oldAmountMinor)}</TD>
                  <TD className="font-medium">{money(h.newAmountMinor)}</TD>
                  <TD className="text-xs text-muted-foreground">
                    {dateOnly(h.effectiveFrom)} → {h.effectiveTo ? dateOnly(h.effectiveTo) : 'open'}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </DialogContent>
    </Dialog>
  );
}
