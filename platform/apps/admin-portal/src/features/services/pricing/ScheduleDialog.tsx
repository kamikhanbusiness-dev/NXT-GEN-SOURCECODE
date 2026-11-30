import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { FormRow } from '@/components/common/FormRow';
import { toastError } from '@/lib/toast-error';
import { toMinor } from '@/lib/utils';
import { usePricingMutations, type Tier } from '../api';

export function ScheduleDialog({
  serviceId,
  tier,
  onClose,
}: {
  serviceId: string;
  tier: Tier | null;
  onClose(): void;
}) {
  const { schedule } = usePricingMutations(serviceId);
  const [amount, setAmount] = React.useState('');
  const [from, setFrom] = React.useState('');
  React.useEffect(() => {
    setAmount(tier ? (tier.amountMinor / 100).toFixed(2) : '');
    setFrom('');
  }, [tier]);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!tier) return;
    try {
      await schedule.mutateAsync({
        id: tier.id,
        body: { amountMinor: toMinor(amount), effectiveFrom: new Date(from).toISOString(), version: tier.version },
      });
      onClose();
    } catch (err) {
      toastError(err);
    }
  }
  return (
    <Dialog open={!!tier} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title={`Change price: ${tier?.name ?? ''}`}
        description="The current price ends when the new one starts. Pending quotations keep their original price."
      >
        <form onSubmit={submit} className="grid gap-4">
          <FormRow label="New price (£)" htmlFor="s-amt">
            <Input
              id="s-amt"
              type="number"
              step="0.01"
              min="0"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </FormRow>
          <FormRow label="From" htmlFor="s-from">
            <Input id="s-from" type="datetime-local" required value={from} onChange={(e) => setFrom(e.target.value)} />
          </FormRow>
          <DialogFooter>
            <Button type="submit" disabled={schedule.isPending || !from}>
              Schedule change
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
