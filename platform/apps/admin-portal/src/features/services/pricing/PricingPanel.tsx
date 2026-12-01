import * as React from 'react';
import { CalendarClock, History, Plus, Tag, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { toastError } from '@/lib/toast-error';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { RequireRole, useAuth } from '@/lib/auth';
import { dateOnly, money, titleCase } from '@/lib/utils';
import { useDiscounts, usePricingMutations, useTiers, type Tier } from '../api';
import { AddTierDialog } from './AddTierDialog';
import { ScheduleDialog } from './ScheduleDialog';
import { HistoryDialog } from './HistoryDialog';
import { AddDiscountDialog } from './AddDiscountDialog';

// ---------------------------------------------------------------- panel
export function PricingPanel({ serviceId }: { serviceId: string }) {
  const [includeEnded, setIncludeEnded] = React.useState(false);
  const [addTier, setAddTier] = React.useState(false);
  const [addDiscount, setAddDiscount] = React.useState(false);
  const [scheduleFor, setScheduleFor] = React.useState<Tier | null>(null);
  const [historyFor, setHistoryFor] = React.useState<Tier | null>(null);
  const tiers = useTiers(serviceId, includeEnded);
  const discounts = useDiscounts(serviceId);
  const { removeTier, removeDiscount } = usePricingMutations(serviceId);
  const confirm = useConfirm();
  const { can } = useAuth();
  const now = Date.now();
  const statusOf = (from: string, to: string | null) =>
    new Date(from).getTime() > now ? (
      <Badge tone="info">Scheduled</Badge>
    ) : to && new Date(to).getTime() <= now ? (
      <Badge>Ended</Badge>
    ) : (
      <Badge tone="success">Live</Badge>
    );

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>Prices</CardTitle>
            <CardDescription>Only admins can change prices. Every change is kept in the price history.</CardDescription>
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <Switch checked={includeEnded} onCheckedChange={setIncludeEnded} />
              Show ended
            </label>
            <RequireRole role="admin">
              <Button size="sm" onClick={() => setAddTier(true)}>
                <Plus />
                Add price
              </Button>
            </RequireRole>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {tiers.isPending ? (
            <div className="p-5">
              <Skeleton className="h-24" />
            </div>
          ) : tiers.error ? (
            <ErrorState error={tiers.error} onRetry={() => tiers.refetch()} />
          ) : tiers.data!.length === 0 ? (
            <EmptyState
              icon={Tag}
              title="No prices yet"
              description="Without a price the website shows “Price on request” and quotes are unpriced."
            />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Name</TH>
                  <TH>Price</TH>
                  <TH>Unit</TH>
                  <TH>Period</TH>
                  <TH>Status</TH>
                  <TH className="text-right">Actions</TH>
                </TR>
              </THead>
              <TBody>
                {tiers.data!.map((t) => (
                  <TR key={t.id}>
                    <TD>
                      <span className="font-medium">{t.name}</span> {t.isDefault && <Badge tone="info">Default</Badge>}
                      <div className="text-xs text-muted-foreground">{t.tierCode}</div>
                    </TD>
                    <TD className="tabular-nums">
                      {money(t.amountMinor, t.currency)}
                      {t.maxAmountMinor !== null && ` – ${money(t.maxAmountMinor, t.currency)}`}
                    </TD>
                    <TD>{titleCase(t.unit)}</TD>
                    <TD className="text-xs text-muted-foreground">
                      {dateOnly(t.effectiveFrom as unknown as string)} →{' '}
                      {t.effectiveTo ? dateOnly(t.effectiveTo as unknown as string) : 'open'}
                    </TD>
                    <TD>{statusOf(t.effectiveFrom as unknown as string, t.effectiveTo as unknown as string | null)}</TD>
                    <TD className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Price history for ${t.name}`}
                          onClick={() => setHistoryFor(t)}
                        >
                          <History />
                        </Button>
                        {can('admin') && !t.effectiveTo && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Schedule a price change for ${t.name}`}
                            onClick={() => setScheduleFor(t)}
                          >
                            <CalendarClock />
                          </Button>
                        )}
                        {can('admin') && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove ${t.name}`}
                            onClick={async () => {
                              if (
                                await confirm({
                                  title: `Remove “${t.name}”?`,
                                  description: 'Existing quotations keep their price snapshot.',
                                  confirmLabel: 'Remove',
                                  destructive: true,
                                })
                              )
                                removeTier.mutate({ id: t.id, version: t.version }, { onError: toastError });
                            }}
                          >
                            <Trash2 />
                          </Button>
                        )}
                      </div>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-start justify-between">
          <div>
            <CardTitle>Offers & discounts</CardTitle>
            <CardDescription>Offers for this service and site-wide offers.</CardDescription>
          </div>
          <RequireRole role="admin">
            <Button size="sm" variant="outline" onClick={() => setAddDiscount(true)}>
              <Plus />
              Add offer
            </Button>
          </RequireRole>
        </CardHeader>
        <CardContent className="p-0">
          {discounts.isPending ? (
            <div className="p-5">
              <Skeleton className="h-16" />
            </div>
          ) : discounts.error ? (
            <ErrorState error={discounts.error} />
          ) : discounts.data!.length === 0 ? (
            <EmptyState title="No offers" />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Offer</TH>
                  <TH>Value</TH>
                  <TH>Period</TH>
                  <TH>Status</TH>
                  <TH />
                </TR>
              </THead>
              <TBody>
                {discounts.data!.map((d) => (
                  <TR key={d.id}>
                    <TD>
                      <span className="font-medium">{d.name}</span>
                      {d.code && <code className="ml-2 rounded bg-muted px-1.5 text-xs">{d.code}</code>}
                      {!d.serviceId && <Badge className="ml-2">All services</Badge>}
                      {d.stackable && (
                        <Badge className="ml-2" tone="info">
                          Stackable
                        </Badge>
                      )}
                    </TD>
                    <TD>{d.kind === 'percent' ? `${d.value}%` : money(d.value)}</TD>
                    <TD className="text-xs text-muted-foreground">
                      {dateOnly(d.validFrom as unknown as string)} →{' '}
                      {d.validTo ? dateOnly(d.validTo as unknown as string) : 'open'}
                    </TD>
                    <TD>{statusOf(d.validFrom as unknown as string, d.validTo as unknown as string | null)}</TD>
                    <TD className="text-right">
                      {can('admin') && (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Remove ${d.name}`}
                          onClick={async () => {
                            if (
                              await confirm({ title: `Remove “${d.name}”?`, confirmLabel: 'Remove', destructive: true })
                            )
                              removeDiscount.mutate(d.id, { onError: toastError });
                          }}
                        >
                          <Trash2 />
                        </Button>
                      )}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <AddTierDialog serviceId={serviceId} open={addTier} onOpenChange={setAddTier} />
      <AddDiscountDialog serviceId={serviceId} open={addDiscount} onOpenChange={setAddDiscount} />
      <ScheduleDialog serviceId={serviceId} tier={scheduleFor} onClose={() => setScheduleFor(null)} />
      <HistoryDialog tier={historyFor} onClose={() => setHistoryFor(null)} />
    </div>
  );
}
