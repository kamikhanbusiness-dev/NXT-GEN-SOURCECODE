import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { call, client, type Schemas } from '@/lib/api';

export type Service = Schemas['ServiceResponse'];
export type Tier = Schemas['PricingTierResponse'];
export type Discount = Schemas['DiscountResponse'];

export const serviceKeys = {
  all: ['services'] as const,
  list: (q: unknown) => ['services', 'list', q] as const,
  detail: (id: string) => ['services', id] as const,
  tiers: (id: string) => ['services', id, 'tiers'] as const,
  discounts: (id: string) => ['discounts', id] as const,
};

export const useServices = (query: Record<string, unknown>) =>
  useQuery({
    queryKey: serviceKeys.list(query),
    queryFn: () => call(() => client.GET('/admin/v1/services', { params: { query: query as never } })),
    placeholderData: keepPreviousData,
  });

export const useService = (id: string | undefined) =>
  useQuery({
    queryKey: serviceKeys.detail(id!),
    enabled: !!id,
    queryFn: () => call(() => client.GET('/admin/v1/services/{id}', { params: { path: { id: id! } } })),
  });

export function useSaveService() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: Record<string, unknown> }) =>
      id
        ? call(() =>
            client.PATCH('/admin/v1/services/{id}', {
              params: { path: { id } },
              body: body as Schemas['UpdateServiceDto'],
            }),
          )
        : call(() => client.POST('/admin/v1/services', { body: body as Schemas['CreateServiceDto'] })),
    onSuccess: (svc) => {
      qc.setQueryData(serviceKeys.detail(svc.id), svc);
      void qc.invalidateQueries({ queryKey: ['services', 'list'] });
      toast.success('Service saved');
    },
  });
}

export function useChangeServiceStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Schemas['ChangeServiceStatusDto'] }) =>
      call(() => client.POST('/admin/v1/services/{id}/status', { params: { path: { id } }, body })),
    onSuccess: (svc) => {
      qc.setQueryData(serviceKeys.detail(svc.id), svc);
      void qc.invalidateQueries({ queryKey: ['services', 'list'] });
      toast.success(`Service is now ${svc.status}`);
    },
  });
}

export function useDeleteService() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Schemas['DeleteServiceDto'] }) =>
      call(() => client.DELETE('/admin/v1/services/{id}', { params: { path: { id } }, body })),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: serviceKeys.all });
      toast.success('Service deleted. Admins can restore it.');
    },
  });
}

// ---------------------------------------------------------------- pricing

export const useTiers = (serviceId: string, includeEnded: boolean) =>
  useQuery({
    queryKey: [...serviceKeys.tiers(serviceId), includeEnded],
    queryFn: () =>
      call(() =>
        client.GET('/admin/v1/services/{id}/pricing', { params: { path: { id: serviceId }, query: { includeEnded } } }),
      ),
  });

export const useDiscounts = (serviceId: string) =>
  useQuery({
    queryKey: serviceKeys.discounts(serviceId),
    queryFn: () =>
      call(() => client.GET('/admin/v1/discounts', { params: { query: { serviceId, includeExpired: true } } })),
  });

export interface PriceHistoryEntry {
  changedAt: string;
  oldAmountMinor: number | null;
  newAmountMinor: number | null;
  effectiveFrom: string | null;
  effectiveTo: string | null;
}
export const usePriceHistory = (tierId: string | null) =>
  useQuery({
    queryKey: ['price-history', tierId],
    enabled: !!tierId,
    queryFn: () =>
      call(() =>
        client.GET('/admin/v1/pricing/{id}/history', { params: { path: { id: tierId! } } }),
      ) as unknown as Promise<PriceHistoryEntry[]>,
  });

export function usePricingMutations(serviceId: string) {
  const qc = useQueryClient();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: serviceKeys.tiers(serviceId) });
    void qc.invalidateQueries({ queryKey: serviceKeys.discounts(serviceId) });
    void qc.invalidateQueries({ queryKey: ['price-history'] });
  };
  return {
    createTier: useMutation({
      mutationFn: (body: Schemas['CreatePricingTierDto']) =>
        call(() => client.POST('/admin/v1/services/{id}/pricing', { params: { path: { id: serviceId } }, body })),
      onSuccess: () => {
        refresh();
        toast.success('Price added');
      },
    }),
    schedule: useMutation({
      mutationFn: ({ id, body }: { id: string; body: Schemas['SchedulePriceChangeDto'] }) =>
        call(() => client.POST('/admin/v1/pricing/{id}/schedule', { params: { path: { id } }, body })),
      onSuccess: () => {
        refresh();
        toast.success('Price change scheduled');
      },
    }),
    removeTier: useMutation({
      mutationFn: ({ id, version }: { id: string; version: number }) =>
        call(() => client.DELETE('/admin/v1/pricing/{id}', { params: { path: { id } }, body: { version } })),
      onSuccess: () => {
        refresh();
        toast.success('Price removed');
      },
    }),
    createDiscount: useMutation({
      mutationFn: (body: Schemas['CreateDiscountDto']) => call(() => client.POST('/admin/v1/discounts', { body })),
      onSuccess: (d) => {
        refresh();
        if (d.conflicts.length)
          toast.warning('Discount saved, but it overlaps another discount', {
            description: `Only the bigger saving applies: ${d.conflicts.map((c) => c.name).join(', ')}`,
          });
        else toast.success('Discount saved');
      },
    }),
    removeDiscount: useMutation({
      mutationFn: (id: string) => call(() => client.DELETE('/admin/v1/discounts/{id}', { params: { path: { id } } })),
      onSuccess: () => {
        refresh();
        toast.success('Discount removed');
      },
    }),
  };
}
