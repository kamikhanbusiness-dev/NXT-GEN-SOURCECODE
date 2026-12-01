import type { Env } from '../../shared/config/env';

type Message = { to: string; subject: string; text: string; replyTo?: string };
const money = (minor: unknown) =>
  typeof minor === 'number' ? `£${(minor / 100).toLocaleString('en-GB', { minimumFractionDigits: 0 })}` : '';

/** Plain-text templates per outbox topic. Unknown topics produce no messages (still marked done). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- outbox payload is per-topic JSON; fields are read defensively
export function renderNotification(topic: string, p: Record<string, any>, env: Env): Message[] {
  const out: Message[] = [];
  const admin = env.BUSINESS_EMAIL;
  switch (topic) {
    case 'quotation.submitted':
      if (admin)
        out.push({
          to: admin,
          subject: `New quote request ${p.reference} from ${p.customerName}`,
          replyTo: p.email ?? undefined,
          text: `${p.customerName} (${p.email ?? '-'}, ${p.phone ?? '-'}) requested a quote.\nEstimate: ${money(p.totalMinor)}\n\nOpen: ${env.ADMIN_PORTAL_URL}/quotations/${p.quotationId}`,
        });
      if (p.email)
        out.push({
          to: p.email,
          subject: `We've received your quote request (${p.reference})`,
          text: `Hi ${p.customerName},\n\nThanks for your request. Your reference is ${p.reference}. We'll be in touch within one working day.\n\nNXTGEN Air Conditioning`,
        });
      break;
    case 'appointment.booked':
    case 'appointment.rescheduled':
      if (p.email)
        out.push({
          to: p.email,
          subject:
            topic === 'appointment.booked' ? `Booking confirmed: ${p.reference}` : `Booking moved: ${p.reference}`,
          text: `Hi ${p.customerName},\n\nYour appointment is on ${p.localStart} (${p.timezone}).\nManage or cancel: ${p.manageUrl ?? 'call us'}\n\nNXTGEN Air Conditioning`,
        });
      if (admin)
        out.push({
          to: admin,
          subject: `${topic === 'appointment.booked' ? 'New booking' : 'Rescheduled'} ${p.reference}`,
          text: `${p.customerName} – ${p.localStart}`,
        });
      break;
    case 'appointment.cancelled':
      if (p.email)
        out.push({
          to: p.email,
          subject: `Booking cancelled: ${p.reference}`,
          text: `Your appointment ${p.reference} has been cancelled.`,
        });
      if (admin)
        out.push({
          to: admin,
          subject: `Cancelled ${p.reference}`,
          text: `${p.customerName} cancelled (${p.cancelledBy}). ${p.reason ?? ''}`,
        });
      break;
    case 'lead.created': {
      // Website call-backs, enquiries and instant-quote requests (manual leads made in the portal are not emailed).
      const kinds: Record<string, string> = {
        callback: 'Call-back request',
        contact_form: 'New enquiry',
        quote_form: 'Online quote request',
      };
      const label = kinds[p.source as string];
      if (admin && label)
        out.push({
          to: admin,
          subject: `${label} from ${p.fullName ?? 'the website'}`,
          replyTo: p.email ?? undefined,
          text: [
            `${label} from the website.`,
            '',
            `Name: ${p.fullName ?? '-'}`,
            `Phone: ${p.phone ?? '-'}`,
            `Email: ${p.email ?? '-'}`,
            p.postcode ? `Postcode: ${p.postcode}` : '',
            p.message ? `\n${p.message}` : '',
            '',
            `Open in the admin portal: ${env.ADMIN_PORTAL_URL}/leads?q=${encodeURIComponent(p.email ?? p.phone ?? p.fullName ?? '')}`,
          ]
            .filter((x) => x !== '')
            .join('\n'),
        });
      break;
    }
    case 'estimate.emailed': {
      // "Email me my estimate" from the website. Every line is server-generated except the
      // greeting name, which the use case has already reduced to letters only.
      if (typeof p.to !== 'string' || typeof p.install !== 'string') break;
      const summary = Array.isArray(p.summary) ? (p.summary as string[]) : [];
      const notes = Array.isArray(p.notes) ? (p.notes as string[]) : [];
      out.push({
        to: p.to,
        subject: `Your air conditioning estimate: ${p.install}`,
        replyTo: admin ?? undefined,
        text: [
          `Hi ${p.greetingName ?? 'there'},`,
          '',
          'Here is the estimate you asked for from our online quote.',
          '',
          `Estimated cost, fully installed: ${p.install} (${p.vat ?? 'inc. VAT'})`,
          p.annual ? `Maintenance plan: ${p.annual} per year` : '',
          '',
          ...summary.map((l) => `- ${l}`),
          ...(notes.length ? ['', ...notes] : []),
          '',
          'This is an indicative range, not a formal quotation. Your fixed price is confirmed after a free, no-obligation site survey.',
          '',
          `Ready to book your free survey? Pick up where you left off: ${env.SITE_URL}/get-a-quote`,
          'Or just reply to this email with any questions.',
          '',
          'NXTGEN Air Conditioning',
          '',
          `You're receiving this because you asked for your estimate at ${env.SITE_URL}. We won't add you to any mailing list.`,
        ]
          .filter((x, i, a) => !(x === '' && a[i - 1] === ''))
          .join('\n'),
      });
      break;
    }
    case 'review.submitted':
      if (admin)
        out.push({
          to: admin,
          subject: `New ${p.rating ?? ''}★ review waiting for approval`,
          text: `${env.ADMIN_PORTAL_URL}/reviews?status=pending`,
        });
      break;
    case 'lead.assigned':
    case 'quotation.assigned':
      if (p.assigneeEmail)
        out.push({
          to: p.assigneeEmail,
          subject: `Assigned to you: ${p.label}`,
          text: `${env.ADMIN_PORTAL_URL}${p.path}`,
        });
      break;
  }
  return out;
}
