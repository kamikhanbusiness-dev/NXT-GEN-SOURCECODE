import * as React from 'react';
import { useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowDown, ArrowUp, Eye, EyeOff, GitBranch, Lock, Pencil, Plus, Rocket, Trash2 } from 'lucide-react';
import { type FieldDefinition, type FormSchema } from '@nxtgen/shared-types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { PageHeader } from '@/components/common/PageHeader';
import { toastError } from '@/lib/toast-error';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { ApiError, call, client } from '@/lib/api';
import { RequireRole, useAuth } from '@/lib/auth';
import { dateTime, titleCase } from '@/lib/utils';
import { FormRenderer } from './FormRenderer';
import { type Field } from './types';
import { FieldDialog } from './FieldDialog';

// ---------------------------------------------------------------- designer
export function FormDesignerPage() {
  const { id = '' } = useParams();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const { can } = useAuth();
  const [editing, setEditing] = React.useState<Field | 'new' | null>(null);
  const [issues, setIssues] = React.useState<{ fieldKey?: string; message: string }[]>([]);
  const [changelog, setChangelog] = React.useState('');
  const q = useQuery({
    queryKey: ['forms', id],
    queryFn: () => call(() => client.GET('/admin/v1/forms/{id}', { params: { path: { id } } })),
  });
  const versions = useQuery({
    queryKey: ['forms', id, 'versions'],
    queryFn: () => call(() => client.GET('/admin/v1/forms/{id}/versions', { params: { path: { id } } })),
  });
  const refresh = () => void qc.invalidateQueries({ queryKey: ['forms'] });

  const reorder = useMutation({
    mutationFn: (items: { id: string; sortOrder: number }[]) =>
      call(() => client.PUT('/admin/v1/forms/{id}/fields/order', { params: { path: { id } }, body: { items } })),
    onSuccess: refresh,
    onError: toastError,
  });
  const remove = useMutation({
    mutationFn: (fieldId: string) =>
      call(() =>
        client.DELETE('/admin/v1/forms/fields/{fieldId}', { params: { path: { fieldId } } }),
      ) as Promise<unknown>,
    onSuccess: (r) => {
      refresh();
      toast.success(
        (r as { unpublished?: boolean }).unpublished
          ? 'Field hidden from future versions (kept for old submissions)'
          : 'Field deleted',
      );
    },
    onError: toastError,
  });
  const publish = useMutation({
    mutationFn: (version: number) =>
      call(() =>
        client.POST('/admin/v1/forms/{id}/publish', { params: { path: { id } }, body: { version, changelog } }),
      ),
    onSuccess: (v) => {
      setIssues([]);
      setChangelog('');
      refresh();
      toast.success(`Version ${v.versionNo} is live on the website`);
    },
    onError: (e) => {
      if (e instanceof ApiError && e.code === 'FORM_DEFINITION_INVALID')
        setIssues((e.details?.issues as typeof issues) ?? [{ message: e.message }]);
      else toastError(e);
    },
  });

  if (q.isPending) return <Skeleton className="h-96" />;
  if (q.error)
    return (
      <Card>
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      </Card>
    );
  const form = q.data!;
  const fields = [...form.fields].sort((a, b) => a.sortOrder - b.sortOrder);
  const draftSchema: FormSchema = {
    formKey: form.key,
    versionNo: 0,
    title: form.name,
    fields: fields
      .filter((f) => f.isPublished)
      .map(
        (f) =>
          ({ ...f, conditions: f.conditions?.rules?.length ? f.conditions : undefined }) as unknown as FieldDefinition,
      ),
  };
  const move = (i: number, dir: -1 | 1) => {
    const next = [...fields];
    [next[i], next[i + dir]] = [next[i + dir]!, next[i]!];
    reorder.mutate(next.map((f, idx) => ({ id: f.id, sortOrder: (idx + 1) * 10 })));
  };

  return (
    <>
      <PageHeader
        title={form.name}
        description={
          form.latestVersionNo
            ? `Version ${form.latestVersionNo} is live${form.hasUnpublishedChanges ? ' · draft has unpublished changes' : ''}`
            : 'Not published yet'
        }
        actions={
          <RequireRole role="admin">
            <Button onClick={() => setEditing('new')}>
              <Plus />
              Add field
            </Button>
          </RequireRole>
        }
      />
      <div className="grid gap-6 xl:grid-cols-5">
        <div className="grid content-start gap-6 xl:col-span-3">
          <Card>
            <CardHeader>
              <CardTitle>Fields (draft)</CardTitle>
              <CardDescription>Only fields marked “live” are included when you publish.</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {fields.length === 0 ? (
                <EmptyState title="No fields yet" />
              ) : (
                <ul className="divide-y">
                  {fields.map((f, i) => {
                    const fieldIssues = issues.filter((x) => x.fieldKey === f.key);
                    return (
                      <li
                        key={f.id}
                        className={`flex items-center gap-3 px-4 py-2.5 ${fieldIssues.length ? 'bg-destructive/5' : ''}`}
                      >
                        {can('admin') && (
                          <div className="flex flex-col">
                            <button
                              type="button"
                              aria-label={`Move ${f.label} up`}
                              disabled={i === 0 || reorder.isPending}
                              onClick={() => move(i, -1)}
                              className="text-muted-foreground disabled:opacity-30"
                            >
                              <ArrowUp className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Move ${f.label} down`}
                              disabled={i === fields.length - 1 || reorder.isPending}
                              onClick={() => move(i, 1)}
                              className="text-muted-foreground disabled:opacity-30"
                            >
                              <ArrowDown className="size-3.5" />
                            </button>
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
                            {f.label}
                            {f.validation?.required && <span className="text-destructive">*</span>}
                            {f.keyLocked && <Lock className="size-3 text-muted-foreground" aria-label="Key locked" />}
                            {f.conditions?.rules?.length ? (
                              <Badge tone="info">
                                <GitBranch className="size-3" />
                                conditional
                              </Badge>
                            ) : null}
                            {f.mapsTo && <Badge>{titleCase(f.mapsTo)}</Badge>}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            <code>{f.key}</code> · {titleCase(f.type)}
                          </p>
                          {fieldIssues.map((x, k) => (
                            <p key={k} role="alert" className="text-xs text-destructive">
                              {x.message}
                            </p>
                          ))}
                        </div>
                        {f.isPublished ? (
                          <Badge tone="success">
                            <Eye className="size-3" />
                            live
                          </Badge>
                        ) : (
                          <Badge>
                            <EyeOff className="size-3" />
                            hidden
                          </Badge>
                        )}
                        {can('admin') && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Edit ${f.label}`}
                              onClick={() => setEditing(f)}
                            >
                              <Pencil />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Remove ${f.label}`}
                              onClick={async () => {
                                if (
                                  await confirm({
                                    title: `Remove “${f.label}”?`,
                                    description: f.keyLocked
                                      ? 'It is used by a published version, so it will be hidden rather than deleted. Old submissions keep it.'
                                      : 'It has never been published and will be deleted.',
                                    confirmLabel: 'Remove',
                                    destructive: true,
                                  })
                                )
                                  remove.mutate(f.id);
                              }}
                            >
                              <Trash2 />
                            </Button>
                          </>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          {can('admin') && (
            <Card>
              <CardHeader>
                <CardTitle>Publish</CardTitle>
                <CardDescription>
                  Creates an immutable version. Visitors with the old form open can still submit for 24 hours.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3">
                {issues
                  .filter((x) => !x.fieldKey)
                  .map((x, k) => (
                    <p key={k} role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                      {x.message}
                    </p>
                  ))}
                <Input
                  aria-label="What changed"
                  placeholder="What changed? (shown in version history)"
                  value={changelog}
                  onChange={(e) => setChangelog(e.target.value)}
                />
                <Button
                  onClick={() => publish.mutate(form.version)}
                  disabled={publish.isPending || !form.hasUnpublishedChanges}
                >
                  <Rocket />
                  Publish version {(form.latestVersionNo ?? 0) + 1}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="xl:col-span-2">
          <Tabs defaultValue="preview" className="sticky top-20">
            <TabsList>
              <TabsTrigger value="preview">
                <Eye className="size-4" />
                Live preview
              </TabsTrigger>
              <TabsTrigger value="versions">Versions</TabsTrigger>
            </TabsList>
            <TabsContent value="preview">
              <Card>
                <CardHeader>
                  <CardTitle>{form.name}</CardTitle>
                  <CardDescription>Draft preview. Validates with the same rules as the server.</CardDescription>
                </CardHeader>
                <CardContent>
                  {draftSchema.fields.length ? (
                    <FormRenderer
                      key={JSON.stringify(draftSchema)}
                      schema={draftSchema}
                      onSubmit={() => toast.success('Valid! This would be accepted.')}
                    />
                  ) : (
                    <p className="text-sm text-muted-foreground">No live fields to preview.</p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
            <TabsContent value="versions">
              <Card>
                <CardContent className="p-0">
                  {versions.isPending ? (
                    <Skeleton className="m-5 h-20" />
                  ) : (
                    <ul className="divide-y">
                      {versions.data?.map((v) => (
                        <li key={v.id} className="px-5 py-3 text-sm">
                          <p className="font-medium">
                            Version {v.versionNo} {v.id === form.currentVersionId && <Badge tone="success">live</Badge>}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {dateTime(v.publishedAt as unknown as string)} ·{' '}
                            {(v.schema as unknown as FormSchema).fields.length} fields
                            {v.changelog && ` · ${v.changelog}`}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
      {editing && (
        <FieldDialog
          form={form}
          field={editing === 'new' ? undefined : editing}
          open
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
