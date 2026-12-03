import type { Env } from '../../shared/config/env';

type Message = { to: string; subject: string; text: string; replyTo?: string };
const gbp = (n: unknown) => `£${Number(n).toLocaleString('en-GB')}`;

/** "Thu 10 Dec 2026 at 09:30" from a London calendar date and optional time. */
export function visitWhen(dueDate: unknown, dueTime: unknown): string {
  if (typeof dueDate !== 'string') return '';
  const d = new Date(`${dueDate}T12:00:00Z`);
  const day = d.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return typeof dueTime === 'string' && dueTime ? `${day} at ${dueTime.slice(0, 5)}` : day;
}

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
          subject: `New quotation request ${p.reference} from ${p.customerName}`,
          replyTo: p.email ?? undefined,
          text: [
            `${p.customerName} asked for a quotation on the website.`,
            '',
            `Phone: ${p.phone ?? '-'}`,
            `Email: ${p.email ?? '-'}`,
            p.postcode ? `Postcode: ${p.postcode}` : '',
            typeof p.installMin === 'number' ? `Online estimate: ${gbp(p.installMin)} – ${gbp(p.installMax)}` : '',
            '',
            `Review it: ${env.ADMIN_PORTAL_URL}/quotations/${p.quotationId}`,
          ]
            .filter((x, i, a) => !(x === '' && a[i - 1] === ''))
            .join('\n'),
        });
      if (p.email)
        out.push({
          to: p.email,
          subject: `We've received your quotation request (${p.reference})`,
          text: `Hi ${p.customerName},\n\nThanks for your request. Your reference is ${p.reference}. We'll be in touch within one working day to arrange a visit.\n\nNXTGEN Air Conditioning`,
        });
      break;
    case 'lead.created': {
      // Website call-backs and enquiries (leads the Owner types into the portal are not emailed).
      const kinds: Record<string, string> = { callback: 'Call-back request', contact_form: 'New enquiry' };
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
            p.serviceLabel ? `About: ${p.serviceLabel}` : '',
            p.message ? `\n${p.message}` : '',
            '',
            `Open the lead: ${env.ADMIN_PORTAL_URL}/leads/${p.leadId}`,
          ]
            .filter((x) => x !== '')
            .join('\n'),
        });
      break;
    }
    case 'visit.assigned': {
      // To the Worker (or Owner) the visit is assigned to.
      if (!p.assigneeEmail) break;
      const when = visitWhen(p.dueDate, p.dueTime);
      out.push({
        to: p.assigneeEmail,
        subject:
          p.reason === 'rescheduled'
            ? `Visit ${p.reference} moved to ${when}`
            : `New visit ${p.reference}: ${p.customerName}, ${when}`,
        text: [
          p.reason === 'rescheduled' ? 'A visit of yours has a new date.' : 'You have a new site visit.',
          '',
          `When: ${when}`,
          `Customer: ${p.customerName}`,
          [p.addressLine, p.postcode].filter(Boolean).length
            ? `Where: ${[p.addressLine, p.postcode].filter(Boolean).join(', ')}`
            : '',
          p.serviceLabel ? `For: ${p.serviceLabel}` : '',
          '',
          `Details and directions: ${env.ADMIN_PORTAL_URL}/visits/${p.visitId}`,
        ]
          .filter((x, i, a) => !(x === '' && a[i - 1] === ''))
          .join('\n'),
      });
      break;
    }
    case 'visit.completed':
      if (admin)
        out.push({
          to: admin,
          subject: `Visit ${p.reference} done: ${p.customerName}`,
          text: `${p.completedByName ?? 'Someone'} marked visit ${p.reference} (${p.customerName}) as done.\n\n${p.remarks ?? ''}\n\n${env.ADMIN_PORTAL_URL}/visits/${p.visitId}`,
        });
      break;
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
  }
  return out;
}
