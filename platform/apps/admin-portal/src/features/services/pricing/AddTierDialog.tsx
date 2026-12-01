import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PRICE_UNITS } from '@nxtgen/shared-types';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Switch } from '@/components/ui/switch';
import { FormRow } from '@/components/common/FormRow';
import { toastError } from '@/lib/toast-error';
import { applyServerErrors } from '@/lib/api';
import { titleCase, toMinor } from '@/lib/utils';
import { usePricingMutations } from '../api';

const pounds = z.coerce.number({ error: 'Enter an amount' }).min(0, 'Cannot be negative').max(1_000_000);

// ---------------------------------------------------------------- tiers
const tierSchema = z
  .object({
    tierCode: z.string().regex(/^[a-z0-9_-]+$/, 'lowercase-with-hyphens'),
    name: z.string().min(1, 'Required').max(80),
    unit: z.enum(PRICE_UNITS),
    amount: pounds,
    maxAmount: z.union([z.literal(''), pounds]).optional(),
    effectiveFrom: z.string().optional(),
    isDefault: z.boolean(),
  })
  .refine((v) => v.maxAmount === '' || v.maxAmount === undefined || Number(v.maxAmount) >= v.amount, {
    path: ['maxAmount'],
    message: 'Must be at least the price',
  });

export function AddTierDialog({
  serviceId,
  open,
  onOpenChange,
}: {
  serviceId: string;
  open: boolean;
  onOpenChange(o: boolean): void;
}) {
  const { createTier } = usePricingMutations(serviceId);
  const form = useForm<z.input<typeof tierSchema>, unknown, z.output<typeof tierSchema>>({
    resolver: zodResolver(tierSchema),
    defaultValues: {
      tierCode: '',
      name: '',
      unit: 'fixed',
      amount: 0,
      maxAmount: '',
      effectiveFrom: '',
      isDefault: false,
    },
  });
  const e = form.formState.errors as Record<string, { message?: string } | undefined>;
  const submit = form.handleSubmit(async (raw) => {
    const v = raw as z.infer<typeof tierSchema>;
    try {
      await createTier.mutateAsync({
        tierCode: v.tierCode,
        name: v.name,
        unit: v.unit,
        amountMinor: toMinor(v.amount),
        maxAmountMinor: v.maxAmount === '' || v.maxAmount === undefined ? null : toMinor(v.maxAmount),
        effectiveFrom: v.effectiveFrom ? new Date(v.effectiveFrom).toISOString() : undefined,
        isDefault: v.isDefault,
      });
      form.reset();
      onOpenChange(false);
    } catch (err) {
      if (!applyServerErrors(err, form.setError)) toastError(err);
    }
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Add a price"
        description="Prices are stored as a history. Quotations already sent keep the price they were given."
      >
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormRow label="Name" htmlFor="t-name" error={e.name?.message}>
              <Input id="t-name" {...form.register('name')} />
            </FormRow>
            <FormRow label="Code" htmlFor="t-code" error={e.tierCode?.message} hint="Stable id, e.g. single-room">
              <Input id="t-code" {...form.register('tierCode')} />
            </FormRow>
            <FormRow label="Unit" htmlFor="t-unit">
              <Controller
                control={form.control}
                name="unit"
                render={({ field }) => (
                  <NativeSelect
                    id="t-unit"
                    value={field.value}
                    onChange={(e) => field.onChange(e.target.value)}
                    onBlur={field.onBlur}
                    ref={field.ref}
                  >
                    {PRICE_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {titleCase(u)}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              />
            </FormRow>
            <FormRow label="Starts" htmlFor="t-from" hint="Empty = now">
              <Input id="t-from" type="datetime-local" {...form.register('effectiveFrom')} />
            </FormRow>
            <FormRow label="Price (£)" htmlFor="t-amt" error={e.amount?.message}>
              <Input id="t-amt" type="number" step="0.01" inputMode="decimal" {...form.register('amount')} />
            </FormRow>
            <FormRow label="Up to (£)" htmlFor="t-max" error={e.maxAmount?.message} hint="Optional, for a range">
              <Input id="t-max" type="number" step="0.01" inputMode="decimal" {...form.register('maxAmount')} />
            </FormRow>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={form.watch('isDefault')} onCheckedChange={(v) => form.setValue('isDefault', v)} />
            Default price for this service
          </label>
          <DialogFooter>
            <Button type="submit" disabled={createTier.isPending}>
              Add price
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
