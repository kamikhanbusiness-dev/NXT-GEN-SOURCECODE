import { Badge } from '@/components/ui/badge';
import { titleCase } from '@/lib/utils';

const TONES: Record<string, 'neutral' | 'info' | 'success' | 'warning' | 'danger'> = {
  active: 'success',
  published: 'success',
  approved: 'success',
  accepted: 'success',
  confirmed: 'success',
  won: 'success',
  completed: 'success',
  draft: 'neutral',
  inactive: 'neutral',
  archived: 'neutral',
  expired: 'neutral',
  cancelled: 'neutral',
  duplicate: 'neutral',
  new: 'info',
  in_review: 'warning',
  quoted: 'info',
  pending: 'warning',
  contacted: 'warning',
  qualified: 'info',
  proposal: 'info',
  scheduled: 'info',
  visit_scheduled: 'success',
  done: 'success',
  not_interested: 'neutral',
  overdue: 'danger',
  rejected: 'danger',
  lost: 'danger',
  no_show: 'danger',
  spam: 'danger',
};

export const StatusBadge = ({ status, className }: { status: string; className?: string }) => (
  <Badge tone={TONES[status] ?? 'neutral'} className={className}>
    {titleCase(status)}
  </Badge>
);
