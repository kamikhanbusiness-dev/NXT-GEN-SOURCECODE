import { Link } from 'react-router';
import { Check, CheckCheck, UserX, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { OpenTimesCard } from './OpenTimesCard';
import { call, client } from '@/lib/api';
import { dateTime } from '@/lib/utils';
import { raw, ResourcePage } from '../../components/resource/ResourcePage';
import { opts, text, status } from '../../components/resource/columns';

export function AppointmentsPage() {
  const { can } = useAuth();
  return (
    <>
      {can('admin') && <OpenTimesCard />}
      <ResourcePage
        cfg={{
          title: 'Bookings',
          description: 'Survey and service appointments. Times are shown in your timezone.',
          path: '/admin/v1/appointments',
          sortable: ['starts_at', 'status', 'created_at'],
          defaultSort: 'starts_at',
          columns: [
            text('reference', 'Reference', 'font-mono text-xs'),
            {
              id: 'customerName',
              header: 'Customer',
              cell: ({ row }) => (
                <div>
                  <p className="font-medium">{row.original.customerName}</p>
                  <p className="text-xs text-muted-foreground">{row.original.email ?? row.original.phone}</p>
                </div>
              ),
            },
            {
              id: 'starts_at',
              header: 'When',
              cell: ({ row }) => <span className="tabular-nums">{dateTime(row.original.startsAt)}</span>,
            },
            {
              id: 'pipeline',
              header: 'For',
              // BUSINESS-RULES #20: the quotation this job carries out, or the lead for a direct booking.
              cell: ({ row }) =>
                row.original.quotationId ? (
                  <Link
                    to={`/quotations/${row.original.quotationId}`}
                    className="text-sm text-primary hover:underline"
                    onClick={(e) => e.stopPropagation()}
                  >
                    Quotation
                  </Link>
                ) : row.original.leadId ? (
                  <Link
                    to={`/leads/${row.original.leadId}`}
                    className="text-sm text-muted-foreground hover:text-foreground"
                    onClick={(e) => e.stopPropagation()}
                  >
                    Direct booking
                  </Link>
                ) : (
                  <span className="text-muted-foreground">—</span>
                ),
            },
            {
              id: 'tz',
              header: 'Customer TZ',
              cell: ({ row }) => <span className="text-xs text-muted-foreground">{row.original.customerTimezone}</span>,
            },
            status(),
          ],
          filters: [
            {
              key: 'status',
              label: 'Status',
              options: opts(['pending', 'confirmed', 'completed', 'cancelled', 'no_show']),
            },
          ],
          actions: [
            {
              label: 'Confirm',
              icon: Check,
              role: 'editor',
              show: (r) => r.status === 'pending',
              run: (r) =>
                raw('POST', `/admin/v1/appointments/${r.id}/status`, { version: r.version, status: 'confirmed' }),
            },
            {
              label: 'Completed',
              icon: CheckCheck,
              role: 'editor',
              show: (r) => r.status === 'confirmed' && new Date(r.startsAt) < new Date(),
              run: (r) =>
                raw('POST', `/admin/v1/appointments/${r.id}/status`, { version: r.version, status: 'completed' }),
            },
            {
              label: 'No-show',
              icon: UserX,
              role: 'editor',
              show: (r) => r.status === 'confirmed' && new Date(r.startsAt) < new Date(),
              run: (r) =>
                raw('POST', `/admin/v1/appointments/${r.id}/status`, { version: r.version, status: 'no_show' }),
            },
            {
              label: 'Cancel',
              icon: X,
              role: 'editor',
              confirm: 'Cancel this booking? The customer is emailed and the slot is released.',
              show: (r) => ['pending', 'confirmed'].includes(r.status),
              run: (r) =>
                call(() =>
                  client.POST('/admin/v1/appointments/{id}/cancel', {
                    params: { path: { id: r.id } },
                    body: { version: r.version, reason: 'Cancelled by admin' },
                  }),
                ),
            },
          ],
        }}
      />
    </>
  );
}
