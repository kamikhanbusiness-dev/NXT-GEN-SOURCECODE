import * as React from 'react';
import { useNavigate, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ExternalLink, MapPin, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Spinner } from '@/components/ui/spinner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { ErrorState } from '@/components/common/ErrorState';
import { FormRow } from '@/components/common/FormRow';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { services as loadServices } from '@/components/resource/option-loaders';
import { toastError } from '@/lib/toast-error';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { slugify } from '@/lib/utils';
import {
  DEFAULT_CATEGORIES,
  useAreaOptions,
  useDeleteProject,
  useProject,
  useProjects,
  useSaveProject,
  type Project,
  type ProjectBody,
} from './api';
import { PhotoGallery } from './PhotoGallery';

const SITE = import.meta.env.VITE_LANDING_URL as string | undefined;

const empty: ProjectBody = {
  title: '',
  slug: '',
  summary: '',
  description: '',
  category: '',
  location: '',
  systemDetails: '',
  serviceId: null,
  areaIds: [],
  completedOn: null,
  images: [],
  isFeatured: false,
  isPublished: false,
  sortOrder: 0,
};

const toBody = (p?: Project): ProjectBody =>
  p
    ? {
        title: p.title,
        slug: p.slug,
        summary: p.summary,
        description: p.description,
        category: p.category,
        location: p.location,
        systemDetails: p.systemDetails,
        serviceId: p.serviceId,
        areaIds: p.areaIds ?? [],
        completedOn: p.completedOn ? p.completedOn.slice(0, 10) : null,
        images: p.images ?? [],
        isFeatured: p.isFeatured,
        isPublished: p.isPublished,
        sortOrder: p.sortOrder,
      }
    : empty;

type Errors = Partial<Record<keyof ProjectBody, string>>;

function validate(v: ProjectBody): Errors {
  const e: Errors = {};
  if (v.title.trim().length < 2) e.title = 'At least 2 characters';
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v.slug)) e.slug = 'Lowercase words separated by hyphens';
  if (v.isPublished && v.images.length === 0) e.images = 'Add at least one photo before publishing';
  return e;
}

export function ProjectEditPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const q = useProject(isNew ? undefined : id);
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
  return <ProjectEditor key={q.data?.version ?? 'new'} project={isNew ? undefined : q.data} />;
}

function ProjectEditor({ project }: { project?: Project }) {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { can } = useAuth();
  const readOnly = !can('editor');
  const save = useSaveProject();
  const del = useDeleteProject();
  const [initial, setInitial] = React.useState(() => toBody(project));
  const [v, setV] = React.useState(initial);
  const [errors, setErrors] = React.useState<Errors>({});
  const slugTouched = React.useRef(!!project);
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);

  const serviceOptions = useQuery({ queryKey: ['options', 'services'], queryFn: loadServices, staleTime: 60_000 });
  const areaOptions = useAreaOptions();
  const all = useProjects({});
  const categories = React.useMemo(() => {
    const used = (all.data?.items ?? []).map((p) => p.category).filter(Boolean);
    return [...new Set([...used, ...DEFAULT_CATEGORIES])];
  }, [all.data]);

  React.useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const set = <K extends keyof ProjectBody>(key: K, value: ProjectBody[K]) => {
    setV((s) => ({ ...s, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const found = validate(v);
    setErrors(found);
    if (Object.keys(found).length) {
      toast.error(Object.values(found)[0]);
      return;
    }
    const body = {
      ...v,
      title: v.title.trim(),
      summary: v.summary.trim(),
      description: v.description.trim(),
      category: v.category.trim(),
      location: v.location.trim(),
      systemDetails: v.systemDetails.trim(),
      images: v.images.map((i) => ({ ...i, alt: i.alt.trim() })),
    };
    try {
      const saved = await save.mutateAsync({
        id: project?.id,
        body: project ? { ...body, version: project.version } : body,
      });
      setInitial(toBody(saved));
      setV(toBody(saved));
      toast.success(saved.isPublished ? 'Saved. It’s live on the website.' : 'Saved as hidden.');
      if (!project) navigate(`/our-work/${saved.id}`, { replace: true });
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fields).length) {
        setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, m]) => [k.split('.')[0], m[0]])) as Errors);
      }
      toastError(err);
    }
  }

  async function onDelete() {
    if (!project) return;
    const ok = await confirm({
      title: `Delete “${project.title}”?`,
      description: 'It is removed from the website straight away. Its photos stay in the media library.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    try {
      await del.mutateAsync(project);
      navigate('/our-work');
    } catch (e) {
      toastError(e);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <PageHeader
        back={{ to: '/our-work', label: 'Our work' }}
        title={project ? project.title : 'New project'}
        description={
          project ? `/our-work/${project.slug}` : 'Add photos and a few details. It stays hidden until you publish it.'
        }
        actions={
          project && (
            <>
              <StatusBadge status={project.isPublished ? 'published' : 'draft'} className="self-center" />
              {project.isPublished && SITE && (
                <Button asChild variant="outline">
                  <a href={`${SITE}/our-work/${project.slug}`} target="_blank" rel="noreferrer">
                    <ExternalLink /> View
                  </a>
                </Button>
              )}
              {!readOnly && (
                <Button type="button" variant="outline" onClick={onDelete} className="text-destructive">
                  <Trash2 /> Delete
                </Button>
              )}
            </>
          )
        }
      />
      <fieldset disabled={readOnly} className="grid gap-6 lg:grid-cols-3">
        <div className="grid content-start gap-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Photos</CardTitle>
              <CardDescription>
                Before and after, the finished unit, the outdoor unit, tidy pipework. 4–10 good photos work best.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <PhotoGallery
                images={v.images}
                onChange={(images) => set('images', images)}
                disabled={readOnly}
                error={errors.images}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>The job</CardTitle>
              <CardDescription>Shown on the project’s own page and in Google results.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormRow label="Title" htmlFor="title" error={errors.title} hint="e.g. Loft bedroom air conditioning">
                  <Input
                    id="title"
                    value={v.title}
                    maxLength={120}
                    aria-invalid={!!errors.title}
                    onChange={(e) => {
                      set('title', e.target.value);
                      if (!slugTouched.current) set('slug', slugify(e.target.value).slice(0, 80));
                    }}
                  />
                </FormRow>
                <FormRow label="Web address" htmlFor="slug" error={errors.slug} hint={`/our-work/${v.slug || '…'}`}>
                  <Input
                    id="slug"
                    value={v.slug}
                    maxLength={80}
                    aria-invalid={!!errors.slug}
                    onChange={(e) => {
                      slugTouched.current = true;
                      set('slug', e.target.value.toLowerCase());
                    }}
                  />
                </FormRow>
              </div>
              <FormRow
                label="Summary"
                htmlFor="summary"
                error={errors.summary}
                hint={`One or two sentences for the gallery card (${v.summary.length}/300)`}
              >
                <Textarea
                  id="summary"
                  rows={2}
                  maxLength={300}
                  value={v.summary}
                  onChange={(e) => set('summary', e.target.value)}
                />
              </FormRow>
              <FormRow
                label="The story"
                htmlFor="description"
                error={errors.description}
                hint="What the customer needed, what you fitted and how it went. Leave a blank line between paragraphs."
              >
                <Textarea
                  id="description"
                  rows={7}
                  maxLength={5000}
                  value={v.description}
                  onChange={(e) => set('description', e.target.value)}
                />
              </FormRow>
            </CardContent>
          </Card>
        </div>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader>
              <CardTitle>On the website</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <CardPreview body={v} />
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="published" className="text-sm font-medium">
                  Published
                  <span className="block text-[11.5px] font-normal text-muted-foreground">Show it on /our-work</span>
                </label>
                <Switch id="published" checked={v.isPublished} onCheckedChange={(c) => set('isPublished', c)} />
              </div>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="featured" className="text-sm font-medium">
                  Featured
                  <span className="block text-[11.5px] font-normal text-muted-foreground">
                    Also show it on the home page
                  </span>
                </label>
                <Switch id="featured" checked={v.isFeatured} onCheckedChange={(c) => set('isFeatured', c)} />
              </div>
              {!readOnly && (
                <Button type="submit" size="lg" disabled={save.isPending || (!dirty && !!project)}>
                  {save.isPending ? <Spinner /> : <Save />}
                  {project ? 'Save changes' : 'Create project'}
                </Button>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <FormRow label="Category" htmlFor="category" hint="Used for the filter buttons on the website">
                <Input
                  id="category"
                  list="project-categories"
                  value={v.category}
                  maxLength={40}
                  placeholder="Home, Office…"
                  onChange={(e) => set('category', e.target.value)}
                />
                <datalist id="project-categories">
                  {categories.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </FormRow>
              <FormRow label="Location" htmlFor="location" hint="Town or area only, never the customer’s address">
                <Input
                  id="location"
                  value={v.location}
                  maxLength={120}
                  placeholder="West Bridgford"
                  onChange={(e) => set('location', e.target.value)}
                />
              </FormRow>
              <FormRow
                label="Area pages"
                htmlFor="area-pages"
                hint="The project also shows on these town pages. Pick the town and any nearby page it proves you cover"
              >
                <div
                  id="area-pages"
                  role="group"
                  aria-label="Area pages"
                  className="grid max-h-56 grid-cols-2 gap-x-3 gap-y-2 overflow-y-auto rounded-md border p-3"
                >
                  {(areaOptions.data ?? []).map((a) => {
                    const checked = v.areaIds.includes(a.id);
                    return (
                      <label key={a.id} className="flex items-center gap-2 text-sm">
                        <Checkbox
                          checked={checked}
                          disabled={readOnly}
                          onCheckedChange={(c) =>
                            set('areaIds', c === true ? [...v.areaIds, a.id] : v.areaIds.filter((x) => x !== a.id))
                          }
                        />
                        <span className={a.isActive ? undefined : 'text-muted-foreground'}>
                          {a.name}
                          {!a.isActive && ' (hidden)'}
                        </span>
                      </label>
                    );
                  })}
                  {areaOptions.isPending && <span className="text-sm text-muted-foreground">Loading areas…</span>}
                </div>
              </FormRow>
              <FormRow label="What we fitted" htmlFor="systemDetails">
                <Input
                  id="systemDetails"
                  value={v.systemDetails}
                  maxLength={160}
                  placeholder="Daikin Stylish · 2 × 2.5 kW wall units"
                  onChange={(e) => set('systemDetails', e.target.value)}
                />
              </FormRow>
              <FormRow label="Service" htmlFor="serviceId" hint="Links the project to that service’s page">
                <NativeSelect
                  id="serviceId"
                  value={v.serviceId ?? ''}
                  onChange={(e) => set('serviceId', e.target.value || null)}
                >
                  <option value="">None</option>
                  {(serviceOptions.data ?? []).map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </NativeSelect>
              </FormRow>
              <FormRow label="Completed" htmlFor="completedOn">
                <Input
                  id="completedOn"
                  type="date"
                  value={v.completedOn ?? ''}
                  max={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => set('completedOn', e.target.value || null)}
                />
              </FormRow>
              <FormRow label="Display order" htmlFor="sortOrder" hint="Lower numbers show first">
                <Input
                  id="sortOrder"
                  type="number"
                  value={v.sortOrder}
                  onChange={(e) => set('sortOrder', Number.parseInt(e.target.value || '0', 10) || 0)}
                />
              </FormRow>
            </CardContent>
          </Card>
        </div>
      </fieldset>
    </form>
  );
}

/** The gallery card as the website draws it (4:3 cover, focus point applied). */
function CardPreview({ body }: { body: ProjectBody }) {
  const cover = body.images[0];
  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-card" aria-label="Preview of the website card">
      <div className="relative aspect-[4/3] bg-muted">
        {cover ? (
          <img
            src={cover.url}
            alt=""
            className="size-full object-cover"
            style={{ objectPosition: `${cover.focalX ?? 50}% ${cover.focalY ?? 50}%` }}
          />
        ) : (
          <div className="grid size-full place-items-center text-[12px] text-muted-foreground">No cover photo yet</div>
        )}
        {body.category && (
          <span className="absolute top-2 left-2 rounded-full bg-white/95 px-2 py-0.5 text-[10.5px] font-semibold uppercase">
            {body.category}
          </span>
        )}
        {body.images.length > 1 && (
          <span className="absolute right-2 bottom-2 rounded-full bg-black/60 px-2 py-0.5 text-[10.5px] text-white">
            {body.images.length} photos
          </span>
        )}
      </div>
      <div className="p-3">
        <p className="line-clamp-2 text-[13.5px] font-semibold">{body.title || 'Project title'}</p>
        {body.location && (
          <p className="mt-1 flex items-center gap-1 text-[11.5px] text-muted-foreground">
            <MapPin className="size-3" /> {body.location}
          </p>
        )}
      </div>
    </div>
  );
}
