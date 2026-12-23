import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Page } from '@nxtgen/shared-types';
import { raw } from '@/components/resource/ResourcePage';
import { uploadMedia } from '@/features/media/api';
import type { PreparedPhoto } from './image-tools';

export interface ProjectImage {
  url: string;
  alt: string;
  width?: number | null;
  height?: number | null;
  /** 0–100: point kept in view when the photo is cropped to a card */
  focalX?: number;
  focalY?: number;
}

export interface Project {
  id: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  category: string;
  location: string;
  systemDetails: string;
  serviceId: string | null;
  /** Service areas whose local page lists this project */
  areaIds: string[];
  completedOn: string | null;
  images: ProjectImage[];
  isFeatured: boolean;
  isPublished: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export type ProjectBody = Omit<Project, 'id' | 'createdAt' | 'updatedAt' | 'version'>;

const PATH = '/admin/v1/projects';
export const projectKeys = {
  all: ['projects'] as const,
  list: (q: unknown) => ['projects', 'list', q] as const,
  detail: (id: string) => ['projects', id] as const,
};

export interface AreaOption {
  id: string;
  name: string;
  isActive: boolean;
}

/** Service areas for the "Area pages" picker, in the same order as Content → Service areas. */
export const useAreaOptions = () =>
  useQuery({
    queryKey: ['options', 'service-areas', 'plain'],
    queryFn: async () => {
      const r = (await raw('GET', '/admin/v1/service-areas', undefined, {
        page: 1,
        pageSize: 100,
        sort: 'sort_order',
      })) as Page<AreaOption>;
      return r.items.map((a) => ({ id: a.id, name: a.name, isActive: a.isActive }));
    },
    staleTime: 60_000,
  });

/** Suggestions for the category box; the owner can type any other. */
export const DEFAULT_CATEGORIES = ['Home', 'Office', 'Commercial', 'Restaurant', 'Retail', 'Server room'];

export const useProjects = (q: { q?: string; isPublished?: boolean; pageSize?: number }) =>
  useQuery({
    queryKey: projectKeys.list(q),
    queryFn: () =>
      raw('GET', PATH, undefined, { page: 1, pageSize: 100, sort: 'sort_order', ...q }) as Promise<Page<Project>>,
    placeholderData: keepPreviousData,
  });

export const useProject = (id: string | undefined) =>
  useQuery({
    queryKey: projectKeys.detail(id ?? ''),
    queryFn: () => raw('GET', `${PATH}/${id}`) as Promise<Project>,
    enabled: !!id,
  });

export function useSaveProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: Partial<ProjectBody> & { version?: number } }) =>
      (id ? raw('PATCH', `${PATH}/${id}`, body) : raw('POST', PATH, body)) as Promise<Project>,
    onSuccess: (p) => {
      qc.setQueryData(projectKeys.detail(p.id), p);
      void qc.invalidateQueries({ queryKey: ['projects', 'list'] });
    },
  });
}

export function useDeleteProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: Project) => raw('DELETE', `${PATH}/${p.id}`, { version: p.version }),
    onSuccess: () => qc.invalidateQueries({ queryKey: projectKeys.all }),
  });
}

export function useReorderProjects() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) =>
      raw('PUT', `${PATH}/order`, { items: ids.map((id, i) => ({ id, sortOrder: (i + 1) * 10 })) }),
    onSettled: () => qc.invalidateQueries({ queryKey: projectKeys.all }),
  });
}

/** Uploads a prepared photo to the public media bucket (it also appears in the media library). */
export async function uploadPhoto(photo: PreparedPhoto, alt: string): Promise<ProjectImage> {
  const media = await uploadMedia(photo.file);
  return { url: media.url, alt, width: photo.width, height: photo.height, focalX: 50, focalY: 50 };
}
