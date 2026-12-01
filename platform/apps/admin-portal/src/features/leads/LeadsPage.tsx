import { LEAD_SOURCES } from '@nxtgen/shared-types';
import {
  CalendarCheck,
  Check,
  FileText,
  Mail,
  MessageSquareQuote,
  PenLine,
  Phone,
  PhoneCall,
  Star,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { titleCase } from '@/lib/utils';

/** Where a lead came from, in plain words. */
const SOURCES: Record<
  string,
  { label: string; icon: React.ElementType; tone: 'danger' | 'info' | 'success' | 'warning' | 'neutral' }
> = {
  callback: { label: 'Call-back', icon: PhoneCall, tone: 'danger' },
  quote_form: { label: 'Quote request', icon: FileText, tone: 'info' },
  contact_form: { label: 'Enquiry', icon: Mail, tone: 'info' },
  booking: { label: 'Booking', icon: CalendarCheck, tone: 'success' },
  review: { label: 'Review', icon: Star, tone: 'warning' },
  phone: { label: 'Phone', icon: Phone, tone: 'neutral' },
  email: { label: 'Email', icon: Mail, tone: 'neutral' },
  referral: { label: 'Referral', icon: Users, tone: 'neutral' },
  manual: { label: 'Added by staff', icon: PenLine, tone: 'neutral' },
  other: { label: 'Other', icon: MessageSquareQuote, tone: 'neutral' },
};

function SourceBadge({ source }: { source: string }) {
  const s = SOURCES[source] ?? { label: titleCase(source), icon: MessageSquareQuote, tone: 'neutral' as const };
  return (
    <Badge tone={s.tone}>
      <s.icon />
      {s.label}
    </Badge>
  );
}
import { call, client } from '@/lib/api';
import { ResourcePage } from '../../components/resource/ResourcePage';
import { services, team } from '../../components/resource/option-loaders';
import { opts, when, status } from '../../components/resource/columns';

export const LeadsPage = () => (
  <ResourcePage
    cfg={{
      title: 'Leads',
      description: 'Every enquiry, deduplicated by email and phone. Repeat enquiries attach to the same lead.',
      path: '/admin/v1/leads',
      // The lead page shows its quotations and jobs (BUSINESS-RULES #20); status is managed there.
      detailPath: (r) => `/leads/${r.id}`,
      sortable: ['full_name', 'score', 'status', 'created_at', 'last_submitted_at'],
      defaultSort: 'created_at',
      defaultDir: 'desc',
      columns: [
        {
          id: 'full_name',
          header: 'Name',
          cell: ({ row }) => (
            <div className="min-w-0">
              <p className="font-medium">{row.original.fullName}</p>
              <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                {row.original.phone && (
                  <a
                    href={`tel:${row.original.phoneE164 ?? row.original.phone}`}
                    className="inline-flex items-center gap-1 hover:text-primary"
                    onClick={(e) => e.stopPropagation()}
                    title="Call"
                  >
                    <Phone className="size-3" />
                    {row.original.phone}
                  </a>
                )}
                {row.original.email && <span className="truncate">{row.original.email}</span>}
              </p>
              {row.original.message && (
                <p className="mt-0.5 line-clamp-1 max-w-md text-xs text-muted-foreground/80">{row.original.message}</p>
              )}
            </div>
          ),
        },
        { id: 'source', header: 'Source', cell: ({ row }) => <SourceBadge source={row.original.source} /> },
        status(),
        {
          id: 'score',
          header: 'Score',
          cell: ({ row }) => <span className="tabular-nums font-medium">{row.original.score}</span>,
        },
        { id: 'submissionCount', header: 'Enquiries', cell: ({ row }) => row.original.submissionCount },
        when('created_at', 'Created'),
      ],
      filters: [
        { key: 'status', label: 'Status', options: opts(['new', 'contacted', 'qualified', 'proposal', 'won', 'lost']) },
        {
          key: 'source',
          label: 'Source',
          options: LEAD_SOURCES.map((v) => ({ value: v, label: SOURCES[v]?.label ?? titleCase(v) })),
        },
      ],
      form: {
        noun: 'Lead',
        role: 'editor',
        defaults: { source: 'phone' },
        fields: [
          { name: 'fullName', label: 'Name', type: 'text', required: true, min: 2, max: 160, only: 'create' },
          {
            name: 'email',
            label: 'Email',
            type: 'text',
            email: true,
            nullable: true,
            only: 'create',
            hint: 'Email or phone: at least one',
          },
          {
            name: 'phone',
            label: 'Phone',
            type: 'text',
            phone: true,
            nullable: true,
            max: 30,
            only: 'create',
            hint: 'UK number, e.g. 07700 900000',
          },
          {
            name: 'postcode',
            label: 'Postcode',
            type: 'text',
            postcode: true,
            nullable: true,
            max: 10,
            only: 'create',
          },
          {
            name: 'source',
            label: 'Source',
            type: 'select',
            required: true,
            options: opts(['phone', 'email', 'referral', 'manual', 'other']),
            only: 'create',
            hint: 'How the enquiry reached you',
          },
          { name: 'serviceId', label: 'Service', type: 'select', options: services, only: 'create' },
          { name: 'message', label: 'Notes', type: 'textarea', max: 5000, only: 'create' },
          {
            name: 'status',
            label: 'Status',
            type: 'select',
            required: true,
            options: opts(['new', 'contacted', 'qualified', 'proposal', 'won', 'lost', 'duplicate']),
            only: 'edit',
          },
          { name: 'assignedTo', label: 'Assigned to', type: 'select', options: team, nullable: true, only: 'edit' },
          { name: 'score', label: 'Score (0–100)', type: 'number', int: true, min: 0, max: 100, only: 'edit' },
          {
            name: 'lostReason',
            label: 'Lost reason',
            type: 'text',
            max: 500,
            min: 3,
            only: 'edit',
            showIf: (v) => v.status === 'lost',
            hint: 'Why it was lost, e.g. “went with a cheaper quote”',
          },
        ],
        validate: (v, mode) => {
          const e: Record<string, string> = {};
          if (mode === 'create' && !String(v.email ?? '').trim() && !String(v.phone ?? '').trim()) {
            e.email = 'Enter an email or a phone number';
            e.phone = 'Enter a phone number or an email';
          }
          if (mode === 'edit' && v.status === 'lost' && !String(v.lostReason ?? '').trim())
            e.lostReason = 'Say why the lead was lost';
          return e;
        },
      },
      actions: [
        {
          label: 'Contacted',
          icon: Check,
          role: 'editor',
          show: (r) => r.status === 'new' && !r.convertedQuotationId && !r.convertedAppointmentId,
          run: (r) =>
            call(() =>
              client.PATCH('/admin/v1/leads/{id}', {
                params: { path: { id: r.id } },
                body: { status: 'contacted', version: r.version },
              }),
            ),
        },
      ],
    }}
  />
);
