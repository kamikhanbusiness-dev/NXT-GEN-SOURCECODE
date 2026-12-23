import { Link } from 'react-router';
import { ArrowRight, CalendarCheck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/common/StatusBadge';
import { visitWhen } from '../sales/shared';
import type { Visit } from './api';
import { OutcomeBadge, outcomeDetail } from './Outcome';

/** The visit scheduled from a quotation or lead, shown on its page. */
export function VisitSummaryCard({ visit }: { visit: Visit }) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <CalendarCheck className="size-4 text-muted-foreground" />
          Visit
        </CardTitle>
        <StatusBadge status={visit.overdue ? 'overdue' : visit.status} />
      </CardHeader>
      <CardContent className="grid gap-1.5 text-sm">
        <p className="font-medium">{visitWhen(visit.dueDate, visit.dueTime)}</p>
        <p className="text-muted-foreground">With {visit.assigneeName ?? 'the team'}</p>
        {visit.status === 'done' && visit.completionRemarks && (
          <p className="mt-1 whitespace-pre-line rounded-lg bg-muted/60 p-2.5">{visit.completionRemarks}</p>
        )}
        {visit.status === 'done' && (
          <p className="mt-1 flex items-center gap-2">
            <OutcomeBadge visit={visit} />
            {outcomeDetail(visit) && <span className="text-muted-foreground">{outcomeDetail(visit)}</span>}
          </p>
        )}
        <Link
          to={`/visits/${visit.id}`}
          className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline"
        >
          Open {visit.reference}
          <ArrowRight className="size-3" />
        </Link>
      </CardContent>
    </Card>
  );
}
