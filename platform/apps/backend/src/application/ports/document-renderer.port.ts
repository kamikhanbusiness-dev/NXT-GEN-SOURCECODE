export interface QuotationDocument {
  reference: string;
  status: string;
  submittedAt: Date;
  validUntil: string | null;
  customerName: string;
  email: string | null;
  phone: string | null;
  postcode: string | null;
  currency: string;
  items: {
    description: string;
    quantity: number;
    unitAmountMinor: number;
    discountMinor: number;
    lineTotalMinor: number;
  }[];
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
}

export interface DocumentRenderer {
  quotationPdf(doc: QuotationDocument): Promise<Buffer>;
}
