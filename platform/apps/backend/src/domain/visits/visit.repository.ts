import type { VisitOutcome, VisitStatus } from '@nxtgen/shared-types';
import type { Visit } from './visit';
import type { ListResult, Paging, Versioned } from '../shared/repository';

export type NewVisit = Pick<
  Visit,
  | 'sourceType'
  | 'quotationId'
  | 'leadId'
  | 'dueDate'
  | 'dueTime'
  | 'assignedTo'
  | 'brief'
  | 'customerName'
  | 'phone'
  | 'email'
  | 'addressLine'
  | 'postcode'
  | 'serviceId'
  | 'serviceLabel'
>;

export interface VisitFilter {
  q?: string;
  status?: VisitStatus[];
  assignedTo?: string;
  /** due_date >= from (YYYY-MM-DD) */
  from?: string;
  /** due_date <= to (YYYY-MM-DD) */
  to?: string;
  /** scheduled and due before this date */
  overdueBefore?: string;
  /** done visits with these outcomes; 'none' = done but no outcome recorded yet */
  outcome?: (VisitOutcome | 'none')[];
}

export type VisitPatch = Partial<
  Pick<
    Visit,
    | 'dueDate'
    | 'dueTime'
    | 'assignedTo'
    | 'brief'
    | 'customerName'
    | 'phone'
    | 'email'
    | 'addressLine'
    | 'postcode'
    | 'status'
    | 'completionRemarks'
    | 'outcome'
    | 'jobValuePence'
    | 'lostReason'
    | 'outcomeNote'
  >
>;

export interface Assignee {
  id: string;
  fullName: string;
  email: string;
  roleKey: string;
}

export interface VisitRepository {
  /** Inserting moves the source quotation / lead to its scheduled state (database trigger). */
  create(v: NewVisit): Promise<Visit>;
  /** Only rows the signed-in user may see (RLS): owners see all, workers their own. */
  findById(id: string): Promise<Visit | null>;
  findBySource(source: { quotationId: string } | { leadId: string }): Promise<Visit | null>;
  list(filter: VisitFilter, paging: Paging): Promise<ListResult<Visit>>;
  update(id: string, expectedVersion: number, patch: VisitPatch): Promise<Versioned<Visit>>;
  /** Active Workers and Owners: who a visit can be assigned to. */
  assignees(): Promise<Assignee[]>;
  countByStatus(assignedTo?: string): Promise<Record<VisitStatus, number> & { overdue: number; today: number }>;
}
