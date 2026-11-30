import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { formatMoney } from '@nxtgen/shared-types';
import type { DocumentRenderer, QuotationDocument } from '../../application/ports/document-renderer.port';

const NAVY = '#1c2033';
const BRAND = '#1f75b3';
const MUTED = '#6b7280';

/** Branded quotation PDF (A4) with pdfkit's built-in fonts. */
@Injectable()
export class PdfKitRenderer implements DocumentRenderer {
  quotationPdf(q: QuotationDocument): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 50,
        info: { Title: `Quotation ${q.reference}`, Author: 'NXTGEN Air Conditioning' },
      });
      const chunks: Buffer[] = [];
      doc.on('data', (c: Buffer) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      const money = (m: number) => formatMoney(m, q.currency);

      doc.rect(0, 0, doc.page.width, 90).fill(NAVY);
      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(22).text('NXTGEN', 50, 32);
      doc.font('Helvetica').fontSize(10).text('Air Conditioning', 50, 58);
      doc
        .font('Helvetica-Bold')
        .fontSize(16)
        .text('QUOTATION', 0, 36, { align: 'right', width: doc.page.width - 50 });

      doc.fillColor(NAVY).moveDown(4);
      const top = 120;
      doc.font('Helvetica-Bold').fontSize(10).text('Prepared for', 50, top);
      doc
        .font('Helvetica')
        .fillColor('#111827')
        .text(q.customerName)
        .text(q.email ?? '')
        .text(q.phone ?? '')
        .text(q.postcode ?? '');
      doc.fillColor(NAVY).font('Helvetica-Bold').text('Reference', 350, top);
      doc.font('Helvetica').fillColor('#111827').text(q.reference, 350);
      doc.fillColor(NAVY).font('Helvetica-Bold').text('Date', 350);
      doc.font('Helvetica').fillColor('#111827').text(q.submittedAt.toISOString().slice(0, 10), 350);
      if (q.validUntil) {
        doc.fillColor(NAVY).font('Helvetica-Bold').text('Valid until', 350);
        doc.font('Helvetica').fillColor('#111827').text(q.validUntil, 350);
      }

      let y = 250;
      const cols = [50, 300, 360, 440];
      doc.rect(50, y - 6, doc.page.width - 100, 22).fill('#eef7fc');
      doc.fillColor(BRAND).font('Helvetica-Bold').fontSize(10);
      ['Description', 'Qty', 'Unit price', 'Total'].forEach((h, i) =>
        doc.text(h, cols[i]!, y, { width: i === 0 ? 240 : 100 }),
      );
      y += 26;
      doc.font('Helvetica').fillColor('#111827');
      if (q.items.length === 0) {
        doc.fillColor(MUTED).text('Pricing to be confirmed after survey.', 50, y);
        y += 20;
      }
      for (const it of q.items) {
        doc.text(it.description, cols[0]!, y, { width: 240 });
        doc.text(String(it.quantity), cols[1]!, y);
        doc.text(money(it.unitAmountMinor), cols[2]!, y);
        doc.text(money(it.lineTotalMinor), cols[3]!, y);
        y += 20;
        if (it.discountMinor > 0) {
          doc
            .fillColor(MUTED)
            .fontSize(9)
            .text(`Includes discount of ${money(it.discountMinor)}`, cols[0]!, y - 6);
          doc.fillColor('#111827').fontSize(10);
          y += 10;
        }
      }
      y += 10;
      doc
        .moveTo(300, y)
        .lineTo(doc.page.width - 50, y)
        .strokeColor('#e5e7eb')
        .stroke();
      y += 10;
      const row = (label: string, value: string, bold = false) => {
        doc
          .font(bold ? 'Helvetica-Bold' : 'Helvetica')
          .fillColor(bold ? NAVY : '#111827')
          .text(label, 360, y)
          .text(value, 440, y);
        y += 18;
      };
      row('Subtotal', money(q.subtotalMinor));
      if (q.discountMinor > 0) row('Discount', `-${money(q.discountMinor)}`);
      row('Total (inc. VAT)', money(q.totalMinor), true);

      doc
        .fillColor(MUTED)
        .fontSize(8)
        .text(
          'This quotation is based on the information provided and is subject to a site survey. Prices include VAT unless stated otherwise.',
          50,
          doc.page.height - 90,
          { width: doc.page.width - 100, align: 'center' },
        );
      doc.end();
    });
  }
}
