import * as React from 'react';
import { useNavigate, useParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Power, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { ErrorState } from '@/components/common/ErrorState';
import { FormRow } from '@/components/common/FormRow';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { toastError } from '@/lib/toast-error';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { ApiError, applyServerErrors } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { slugify } from '@/lib/utils';
import { useChangeServiceStatus, useDeleteService, useSaveService, useService, type Service } from './api';
import { PricingPanel } from './pricing/PricingPanel';

const schema = z.object({
  name: z.string().trim().min(2, 'At least 2 characters').max(120),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Lowercase words separated by hyphens')
    .max(80),
  summary: z.string().max(300, 'Keep it under 300 characters'),
  description: z.string().max(20000),
  icon: z.string().max(60),
  benefits: z.string(),
  isFeatured: z.boolean(),
  sortOrder: z.coerce.number().int(),
});
type Values = z.infer<typeof schema>;

const toValues = (s?: Service): Values => ({
  name: s?.name ?? '',
  slug: s?.slug ?? '',
  summary: s?.summary ?? '',
  description: s?.description ?? '',
  icon: s?.icon ?? '',
  benefits: (s?.benefits ?? []).join('\n'),
  isFeatured: s?.isFeatured ?? false,
  sortOrder: s?.sortOrder ?? 0,
});

export function ServiceEditPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const q = useService(isNew ? undefined : id);
  if (!isNew && q.isPending)
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96" />
      </div>
    );
  if (!isNew && q.error)
    return (
      <Card>
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      </Card>
    );
  return <ServiceEditor key={q.data?.version ?? 'new'} service={isNew ? undefined : q.data} />;
}

function ServiceEditor({ service }: { service?: Service }) {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { can } = useAuth();
  const readOnly = !can('editor');
  const save = useSaveService();
  const changeStatus = useChangeServiceStatus();
  const del = useDeleteService();
  const form = useForm<Values>({ resolver: zodResolver(schema) as never, defaultValues: toValues(service) });
  const {
    register,
    formState: { errors, isDirty },
  } = form;
  const slugTouched = React.useRef(!!service);

  React.useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (isDirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [isDirty]);

  const onSubmit = form.handleSubmit(async (v) => {
    const body = {
      ...v,
      icon: v.icon || null,
      benefits: v.benefits
        .split('\n')
        .map((b) => b.trim())
        .filter(Boolean),
    };
    try {
      const saved = await save.mutateAsync({
        id: service?.id,
        body: service ? { ...body, version: service.version } : body,
      });
      form.reset(toValues(saved));
      if (!service) navigate(`/services/${saved.id}`, { replace: true });
    } catch (e) {
      if (!applyServerErrors(e, form.setError)) toastError(e);
    }
  });

  /** BUSINESS-RULES #1: on SERVICE_IN_USE, explain the impact and let admins force it. */
  async function setStatus(status: 'active' | 'inactive') {
    if (!service) return;
    try {
      await changeStatus.mutateAsync({ id: service.id, body: { status, version: service.version } });
    } catch (e) {
      if (!(e instanceof ApiError) || e.code !== 'SERVICE_IN_USE') return toastError(e);
      const d = e.details as { openQuotations: number; upcomingAppointments: number; canForce: boolean };
      if (!d.canForce) return toastError(e);
      const ok = await confirm({
        title: 'This service is in use',
        description: (
          <div className="space-y-2">
            <p>
              It has <b>{d.openQuotations}</b> open quotation(s) and <b>{d.upcomingAppointments}</b> upcoming
              booking(s).
            </p>
            <p>
              Deactivating hides it from the website and new enquiries. Existing quotations and bookings keep it and are
              not cancelled.
            </p>
          </div>
        ),
        confirmLabel: 'Deactivate anyway',
        destructive: true,
      });
      if (ok)
        await changeStatus
          .mutateAsync({ id: service.id, body: { status, version: service.version, force: true } })
          .catch(toastError);
    }
  }

  async function onDelete() {
    if (!service) return;
    const ok = await confirm({
      title: `Delete “${service.name}”?`,
      description: 'It is removed from the website. Records that reference it are kept, and an admin can restore it.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    try {
      await del.mutateAsync({ id: service.id, body: { version: service.version } });
      navigate('/services');
    } catch (e) {
      if (e instanceof ApiError && e.code === 'SERVICE_IN_USE' && (e.details as { canForce?: boolean })?.canForce) {
        if (
          await confirm({
            title: 'Service is in use',
            description: e.message,
            confirmLabel: 'Delete anyway',
            destructive: true,
          })
        ) {
          await del
            .mutateAsync({ id: service.id, body: { version: service.version, force: true } })
            .then(() => navigate('/services'))
            .catch(toastError);
        }
      } else toastError(e);
    }
  }

  return (
    <>
      <PageHeader
        title={service ? service.name : 'New service'}
        description={service ? `/${service.slug}` : 'Starts as a draft. Activate it to show it on the website.'}
        actions={
          service &&
          !readOnly && (
            <>
              <StatusBadge status={service.status} className="self-center" />
              {service.status === 'active' ? (
                <Button variant="outline" onClick={() => setStatus('inactive')} disabled={changeStatus.isPending}>
                  <Power />
                  Deactivate
                </Button>
              ) : (
                <Button variant="outline" onClick={() => setStatus('active')} disabled={changeStatus.isPending}>
                  <Power />
                  Activate
                </Button>
              )}
              <Button variant="outline" onClick={onDelete} className="text-destructive">
                <Trash2 />
                Delete
              </Button>
            </>
          )
        }
      />
      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="pricing" disabled={!service}>
            Pricing & offers
          </TabsTrigger>
        </TabsList>
        <TabsContent value="details">
          <form onSubmit={onSubmit} noValidate>
            <fieldset disabled={readOnly} className="grid gap-6 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Content</CardTitle>
                  <CardDescription>Shown on the services page and the service's own page.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormRow label="Name" htmlFor="name" error={errors.name?.message}>
                      <Input
                        id="name"
                        aria-invalid={!!errors.name}
                        {...register('name', {
                          onChange: (e) => {
                            if (!slugTouched.current)
                              form.setValue('slug', slugify(e.target.value), { shouldValidate: true });
                          },
                        })}
                      />
                    </FormRow>
                    <FormRow
                      label="URL slug"
                      htmlFor="slug"
                      error={errors.slug?.message}
                      hint="Changing it changes the page address"
                    >
                      <Input
                        id="slug"
                        aria-invalid={!!errors.slug}
                        {...register('slug', {
                          onChange: () => {
                            slugTouched.current = true;
                          },
                        })}
                      />
                    </FormRow>
                  </div>
                  <FormRow
                    label="Summary"
                    htmlFor="summary"
                    error={errors.summary?.message}
                    hint="One or two sentences for cards and search results"
                  >
                    <Textarea id="summary" rows={2} {...register('summary')} />
                  </FormRow>
                  <FormRow label="Description" htmlFor="description" error={errors.description?.message}>
                    <Textarea id="description" rows={7} {...register('description')} />
                  </FormRow>
                  <FormRow label="Benefits" htmlFor="benefits" hint="One per line (max 12)">
                    <Textarea id="benefits" rows={4} {...register('benefits')} />
                  </FormRow>
                </CardContent>
              </Card>
              <div className="grid content-start gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Display</CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-4">
                    <div className="flex items-center justify-between">
                      <label htmlFor="featured" className="text-sm font-medium">
                        Featured on home page
                      </label>
                      <Switch
                        id="featured"
                        checked={form.watch('isFeatured')}
                        onCheckedChange={(v) => form.setValue('isFeatured', v, { shouldDirty: true })}
                      />
                    </div>
                    <FormRow label="Icon" htmlFor="icon" hint="Lucide icon name, e.g. snowflake">
                      <Input id="icon" {...register('icon')} />
                    </FormRow>
                    <FormRow label="Display order" htmlFor="sortOrder" error={errors.sortOrder?.message}>
                      <Input id="sortOrder" type="number" {...register('sortOrder')} />
                    </FormRow>
                  </CardContent>
                </Card>
                {!readOnly && (
                  <Button type="submit" size="lg" disabled={save.isPending || (!isDirty && !!service)}>
                    {save.isPending ? <Spinner /> : <Save />}
                    {service ? 'Save changes' : 'Create service'}
                  </Button>
                )}
              </div>
            </fieldset>
          </form>
        </TabsContent>
        <TabsContent value="pricing">{service && <PricingPanel serviceId={service.id} />}</TabsContent>
      </Tabs>
    </>
  );
}
