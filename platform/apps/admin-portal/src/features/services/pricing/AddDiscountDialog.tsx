import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Switch } from '@/components/ui/switch';
import { FormRow } from '@/components/common/FormRow';
import { toastError } from '@/lib/toast-error';
import { applyServerErrors } from '@/lib/api';
import { toMinor } from '@/lib/utils';
import { usePricingMutations } from '../api';

// ---------------------------------------------------------------- discounts
const discountSchema = z
  .object({
    name: z.string().min(1, 'Required').max(120),
    code: z
      .string()
      .regex(/^([A-Z0-9_-]{3,32})?$/, '3–32 capitals/digits, or empty')
      .optional(),
    kind: z.enum(['percent', 'fixed']),
    value: z.coerce.number().positive('Must be positive'),
    validFrom: z.string().min(1, 'Required'),
    validTo: z.string().optional(),
    stackable: z.boolean(),
  })
  .refine((v) => v.kind === 'fixed' || v.value <= 100, { path: ['value'], message: 'Percent must be 100 or less' })
  .refine((v) => !v.validTo || v.validTo > v.validFrom, { path: ['validTo'], message: 'Must be after the start' });

export function AddDiscountDialog({
  serviceId,
  open,
  onOpenChange,
}: {
  serviceId: string;
  open: boolean;
  onOpenChange(o: boolean): void;
}) {
  const { createDiscount } = usePricingMutations(serviceId);
  const form = useForm<z.input<typeof discountSchema>, unknown, z.output<typeof discountSchema>>({
    resolver: zodResolver(discountSchema),
    defaultValues: { name: '', code: '', kind: 'percent', value: 10, validFrom: '', validTo: '', stackable: false },
  });
  const e = form.formState.errors as Record<string, { message?: string } | undefined>;
  const kind = form.watch('kind') as string;
  const submit = form.handleSubmit(async (raw) => {
    const v = raw as z.infer<typeof discountSchema>;
    try {
      await createDiscount.mutateAsync({
        serviceId,
        name: v.name,
        code: v.code || null,
        kind: v.kind,
        value: v.kind === 'fixed' ? toMinor(v.value) : v.value,
        validFrom: new Date(v.validFrom).toISOString(),
        validTo: v.validTo ? new Date(v.validTo).toISOString() : null,
        stackable: v.stackable,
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
        title="Add an offer"
        description="Expired offers are ignored automatically. If offers overlap, customers get the single biggest saving unless offers are stackable."
      >
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormRow label="Name" htmlFor="d-name" error={e.name?.message}>
              <Input id="d-name" {...form.register('name')} />
            </FormRow>
            <FormRow label="Code" htmlFor="d-code" error={e.code?.message} hint="Empty = applied automatically">
              <Input id="d-code" {...form.register('code', { setValueAs: (v: string) => v.toUpperCase() })} />
            </FormRow>
            <FormRow label="Type" htmlFor="d-kind">
              <Controller
                control={form.control}
                name="kind"
                render={({ field }) => (
                  <NativeSelect
                    id="d-kind"
                    value={field.value}
                    onChange={(e) => field.onChange(e.target.value)}
                    onBlur={field.onBlur}
                    ref={field.ref}
                  >
                    <option value="percent">Percent off</option>
                    <option value="fixed">Amount off (£)</option>
                  </NativeSelect>
                )}
              />
            </FormRow>
            <FormRow label={kind === 'percent' ? 'Percent' : 'Amount (£)'} htmlFor="d-val" error={e.value?.message}>
              <Input id="d-val" type="number" step="0.01" {...form.register('value')} />
            </FormRow>
            <FormRow label="Starts" htmlFor="d-from" error={e.validFrom?.message}>
              <Input id="d-from" type="datetime-local" {...form.register('validFrom')} />
            </FormRow>
            <FormRow label="Ends" htmlFor="d-to" error={e.validTo?.message} hint="Optional">
              <Input id="d-to" type="datetime-local" {...form.register('validTo')} />
            </FormRow>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={form.watch('stackable')} onCheckedChange={(v) => form.setValue('stackable', v)} />
            Can combine with other stackable offers
          </label>
          <DialogFooter>
            <Button type="submit" disabled={createDiscount.isPending}>
              Save offer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
