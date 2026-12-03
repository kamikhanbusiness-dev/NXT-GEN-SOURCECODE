import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { ManualActivityKind, Page } from '@nxtgen/shared-types';
import { call, client, type Schemas } from '@/lib/api';

export type Quotation = Schemas['QuotationResponse'];
export type QuotationDetail = Schemas['QuotationDetailResponse'];
export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  roleKey: string;
  isActive: boolean;
}

export const useQuotations = (query: Record<string, unknown>) =>
  useQuery({
    queryKey: ['quotations', 'list', query],
    queryFn: async () =>
      (await call(() =>
        client.GET('/admin/v1/quotations', { params: { query: query as never } }),
      )) as unknown as Page<Quotation>,
    placeholderData: keepPreviousData,
  });

export const useQuotationCounts = () =>
  useQuery({
    queryKey: ['quotations', 'counts'],
    queryFn: () => call(() => client.GET('/admin/v1/quotations/status-counts')),
  });

export const useQuotation = (id: string) =>
  useQuery({
    queryKey: ['quotations', id],
    queryFn: () => call(() => client.GET('/admin/v1/quotations/{id}', { params: { path: { id } } })),
  });

export const useTeam = () =>
  useQuery({
    queryKey: ['users'],
    staleTime: 5 * 60_000,
    queryFn: () => call(() => client.GET('/admin/v1/users')) as unknown as Promise<AdminUser[]>,
  });

export function useQuotationMutations(id: string) {
  const qc = useQueryClient();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['quotations'] });
    void qc.invalidateQueries({ queryKey: ['visits'] });
    void qc.invalidateQueries({ queryKey: ['dashboard'] });
  };
  const path = { params: { path: { id } } };
  return {
    activity: useMutation({
      mutationFn: (body: { body: string; kind: ManualActivityKind }) =>
        call(() => client.POST('/admin/v1/quotations/{id}/activity', { ...path, body })),
      onSuccess: refresh,
    }),
    schedule: useMutation({
      mutationFn: (body: Schemas['ScheduleVisitDto']) =>
        call(() => client.POST('/admin/v1/quotations/{id}/schedule-visit', { ...path, body })),
      onSuccess: (r) => {
        refresh();
        toast.success(`Visit ${r.visit.reference} scheduled`, {
          description: `${r.visit.assigneeName ?? 'The assignee'} has been emailed.`,
        });
      },
    }),
    reject: useMutation({
      mutationFn: (body: Schemas['RejectQuotationDto']) =>
        call(() => client.POST('/admin/v1/quotations/{id}/reject', { ...path, body })),
      onSuccess: () => {
        refresh();
        toast.success('Quotation rejected');
      },
    }),
    expire: useMutation({
      mutationFn: (version: number) =>
        call(() => client.POST('/admin/v1/quotations/{id}/expire', { ...path, body: { version } })),
      onSuccess: () => {
        refresh();
        toast.success('Quotation expired');
      },
    }),
    remove: useMutation({
      mutationFn: (version: number) =>
        call(() => client.DELETE('/admin/v1/quotations/{id}', { ...path, body: { version } })),
      onSuccess: () => {
        refresh();
        toast.success('Quotation deleted');
      },
    }),
  };
}
