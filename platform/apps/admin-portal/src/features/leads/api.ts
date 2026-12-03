import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { ManualActivityKind, Page } from '@nxtgen/shared-types';
import { call, client, type Schemas } from '@/lib/api';

export type Lead = Schemas['LeadResponse'];
export type LeadDetail = Schemas['LeadDetailResponse'];

export const useLeads = (query: Record<string, unknown>) =>
  useQuery({
    queryKey: ['leads', 'list', query],
    queryFn: async () =>
      (await call(() => client.GET('/admin/v1/leads', { params: { query: query as never } }))) as unknown as Page<Lead>,
    placeholderData: keepPreviousData,
  });

export const useLeadCounts = () =>
  useQuery({ queryKey: ['leads', 'counts'], queryFn: () => call(() => client.GET('/admin/v1/leads/status-counts')) });

export const useLead = (id: string) =>
  useQuery({
    queryKey: ['leads', id],
    queryFn: () => call(() => client.GET('/admin/v1/leads/{id}', { params: { path: { id } } })),
  });

function useRefresh() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ['leads'] });
    void qc.invalidateQueries({ queryKey: ['visits'] });
    void qc.invalidateQueries({ queryKey: ['dashboard'] });
  };
}

export function useCreateLead() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: Schemas['CreateLeadDto']) => call(() => client.POST('/admin/v1/leads', { body })),
    onSuccess: (l) => {
      refresh();
      toast.success(l.outcome === 'attached' ? `Added to the open lead for ${l.fullName}` : 'Lead added');
    },
  });
}

export function useLeadMutations(id: string) {
  const refresh = useRefresh();
  const path = { params: { path: { id } } };
  return {
    activity: useMutation({
      mutationFn: (body: { body: string; kind: ManualActivityKind }) =>
        call(() => client.POST('/admin/v1/leads/{id}/activity', { ...path, body })),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: (body: Schemas['UpdateLeadDto']) =>
        call(() => client.PATCH('/admin/v1/leads/{id}', { ...path, body })),
      onSuccess: () => {
        refresh();
        toast.success('Contact details saved');
      },
    }),
    contacted: useMutation({
      mutationFn: (body: Schemas['MarkContactedDto']) =>
        call(() => client.POST('/admin/v1/leads/{id}/mark-contacted', { ...path, body })),
      onSuccess: () => {
        refresh();
        toast.success('Marked contacted');
      },
    }),
    notInterested: useMutation({
      mutationFn: (body: Schemas['MarkNotInterestedDto']) =>
        call(() => client.POST('/admin/v1/leads/{id}/mark-not-interested', { ...path, body })),
      onSuccess: () => {
        refresh();
        toast.success('Marked not interested');
      },
    }),
    schedule: useMutation({
      mutationFn: (body: Schemas['ScheduleVisitDto']) =>
        call(() => client.POST('/admin/v1/leads/{id}/schedule-visit', { ...path, body })),
      onSuccess: (r) => {
        refresh();
        toast.success(`Visit ${r.visit.reference} scheduled`, {
          description: `${r.visit.assigneeName ?? 'The assignee'} has been emailed.`,
        });
      },
    }),
    remove: useMutation({
      mutationFn: (version: number) =>
        call(() => client.DELETE('/admin/v1/leads/{id}', { ...path, body: { version } })),
      onSuccess: () => {
        refresh();
        toast.success('Lead deleted');
      },
    }),
  };
}
