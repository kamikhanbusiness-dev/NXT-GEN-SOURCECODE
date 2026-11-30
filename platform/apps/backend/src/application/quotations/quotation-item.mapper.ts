import { type PricedLine } from '../../domain/services/pricing';
import { type NewQuotationItem } from '../../domain/quotations/quotation.repository';

export function toItem(l: PricedLine, serviceId: string | null, sortOrder: number): NewQuotationItem {
  return {
    serviceId,
    pricingId: l.snapshot.tier.id,
    description: l.description,
    quantity: l.quantity,
    unit: l.unit,
    unitAmountMinor: l.unitAmountMinor,
    discountMinor: l.discountMinor,
    lineTotalMinor: l.lineTotalMinor,
    snapshot: l.snapshot,
    sortOrder,
  };
}
