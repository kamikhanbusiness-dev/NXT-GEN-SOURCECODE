import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { QuotationStatus } from '@nxtgen/shared-types';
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
      )) as unknown as import('@nxtgen/shared-types').Page<Quotation>,
    placeholderData: keepPreviousData,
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

export function useQuotationMutations(id?: string) {
  const qc = useQueryClient();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['quotations'] });
    void qc.invalidateQueries({ queryKey: ['dashboard'] });
  };
  return {
    status: useMutation({
      mutationFn: (body: Schemas['ChangeQuotationStatusDto']) =>
        call(() => client.POST('/admin/v1/quotations/{id}/status', { params: { path: { id: id! } }, body })),
      onSuccess: (q) => {
        refresh();
        toast.success(`Marked as ${q.status.replace('_', ' ')}`);
      },
    }),
    assign: useMutation({
      mutationFn: (body: Schemas['AssignQuotationDto']) =>
        call(() => client.PATCH('/admin/v1/quotations/{id}/assignee', { params: { path: { id: id! } }, body })),
      onSuccess: () => {
        refresh();
        toast.success('Assignment updated');
      },
    }),
    note: useMutation({
      mutationFn: (body: Schemas['AddNoteDto']) =>
        call(() => client.POST('/admin/v1/quotations/{id}/notes', { params: { path: { id: id! } }, body })),
      onSuccess: refresh,
    }),
    reprice: useMutation({
      mutationFn: (version: number) =>
        call(() =>
          client.POST('/admin/v1/quotations/{id}/reprice', { params: { path: { id: id! } }, body: { version } }),
        ),
      onSuccess: () => {
        refresh();
        toast.success('Re-priced at current prices');
      },
    }),
    bulkStatus: useMutation({
      mutationFn: (body: { ids: string[]; status: QuotationStatus }) =>
        call(() => client.POST('/admin/v1/quotations/bulk/status', { body })),
      onSuccess: (r) => {
        refresh();
        if (r.failed.length === 0) toast.success(`Updated ${r.succeeded.length} quotation(s)`);
        else
          toast.warning(`Updated ${r.succeeded.length}, ${r.failed.length} could not be changed`, {
            description: r.failed
              .slice(0, 3)
              .map((f) => (f.error as { message?: string } | undefined)?.message)
              .join(' · '),
          });
      },
    }),
  };
}
