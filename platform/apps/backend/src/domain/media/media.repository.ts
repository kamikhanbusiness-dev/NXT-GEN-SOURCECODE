import type { ListResult, Paging } from '../shared/repository';

export interface MediaItem {
  id: string;
  path: string;
  url: string;
  fileName: string;
  mime: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  alt: string;
  createdAt: Date;
  version: number;
}

export interface MediaRepository {
  list(filter: { q?: string }, paging: Paging): Promise<ListResult<MediaItem>>;
  findById(id: string): Promise<MediaItem | null>;
  create(item: Omit<MediaItem, 'id' | 'createdAt' | 'version'>): Promise<MediaItem>;
  updateAlt(id: string, expectedVersion: number, alt: string): Promise<MediaItem | 'conflict' | null>;
  remove(id: string): Promise<boolean>;
}
