import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { Page } from '@nxtgen/shared-types';
import { call, client, type Schemas } from '@/lib/api';

export type Visit = Schemas['VisitResponse'];
export type VisitDetail = Schemas['VisitDetailResponse'];
export type VisitTab = 'today' | 'upcoming' | 'overdue' | 'done';

/** Tab → API filter. Done reads newest first; the rest are to-do lists, soonest first. */
export const tabQuery = (tab: VisitTab) => (tab === 'done' ? { status: 'done' } : { view: tab });

export const useVisits = (query: Record<string, unknown>) =>
  useQuery({
    queryKey: ['visits', 'list', query],
    queryFn: async () =>
      (await call(() =>
        client.GET('/admin/v1/visits', { params: { query: query as never } }),
      )) as unknown as Page<Visit>,
    placeholderData: keepPreviousData,
  });

export const useVisitCounts = () =>
  useQuery({ queryKey: ['visits', 'counts'], queryFn: () => call(() => client.GET('/admin/v1/visits/counts')) });

export const useVisit = (id: string) =>
  useQuery({
    queryKey: ['visits', id],
    queryFn: () => call(() => client.GET('/admin/v1/visits/{id}', { params: { path: { id } } })),
  });

export function useVisitMutations(id: string) {
  const qc = useQueryClient();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['visits'] });
    void qc.invalidateQueries({ queryKey: ['quotations'] });
    void qc.invalidateQueries({ queryKey: ['leads'] });
    void qc.invalidateQueries({ queryKey: ['dashboard'] });
  };
  const path = { params: { path: { id } } };
  return {
    update: useMutation({
      mutationFn: (body: Schemas['UpdateVisitDto']) =>
        call(() => client.PATCH('/admin/v1/visits/{id}', { ...path, body })),
      onSuccess: () => {
        refresh();
        toast.success('Visit updated');
      },
    }),
    complete: useMutation({
      mutationFn: (body: Schemas['CompleteVisitDto']) =>
        call(() => client.POST('/admin/v1/visits/{id}/complete', { ...path, body })),
      onSuccess: () => {
        refresh();
        toast.success('Visit marked done');
      },
    }),
    outcome: useMutation({
      mutationFn: (body: Schemas['RecordOutcomeDto']) =>
        call(() => client.POST('/admin/v1/visits/{id}/outcome', { ...path, body })),
      onSuccess: () => {
        refresh();
        void qc.invalidateQueries({ queryKey: ['sales-report'] });
        toast.success('Outcome saved');
      },
    }),
    note: useMutation({
      mutationFn: (body: Schemas['AddActivityDto']) =>
        call(() => client.POST('/admin/v1/visits/{id}/activity', { ...path, body })),
      onSuccess: refresh,
    }),
  };
}
