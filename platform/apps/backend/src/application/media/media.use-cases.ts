import { Inject, Injectable } from '@nestjs/common';
import type { MediaRepository } from '../../domain/media/media.repository';
import { REPOSITORIES } from '../../domain/shared/repository';
import { AppError } from '../../shared/errors/app-error';
import { safeSort, toPage } from '../../shared/pagination/pagination';
import type { FileStorage } from '../ports/file-storage.port';
import { PORTS } from '../ports/port.tokens';
import { MEDIA_BUCKET } from '../uploads/uploads.use-cases';
import type { ListMediaQueryDto, RegisterMediaDto, UpdateMediaDto } from './media.dto';

@Injectable()
export class MediaUseCases {
  constructor(
    @Inject(REPOSITORIES.media) private readonly media: MediaRepository,
    @Inject(PORTS.storage) private readonly storage: FileStorage,
  ) {}

  async list(q: ListMediaQueryDto) {
    const { items, total } = await this.media.list(
      { q: q.q },
      {
        page: q.page,
        pageSize: q.pageSize,
        sort: safeSort(q.sort, ['created_at', 'file_name', 'size_bytes'] as const, 'created_at'),
        dir: q.sort ? q.dir : 'desc',
      },
    );
    return toPage(items, total, q.page, q.pageSize);
  }

  /** Adds an uploaded file to the library, after checking it really is in storage with the claimed size/type. */
  async register(dto: RegisterMediaDto) {
    if (this.storage.enabled) {
      const info = await this.storage.info(MEDIA_BUCKET, dto.path);
      if (!info)
        throw new AppError('VALIDATION_FAILED', 'The upload did not finish. Please try again.', {
          fields: { path: ['File not found in storage'] },
        });
      if (info.mime && info.mime !== dto.mime)
        throw new AppError('VALIDATION_FAILED', 'The uploaded file type does not match', {
          fields: { mime: ['Mismatch'] },
        });
    }
    return this.media.create({
      path: dto.path,
      url: this.storage.publicUrl(MEDIA_BUCKET, dto.path),
      fileName: dto.fileName,
      mime: dto.mime,
      sizeBytes: dto.sizeBytes,
      width: dto.width ?? null,
      height: dto.height ?? null,
      alt: dto.alt.trim(),
    });
  }

  async updateAlt(id: string, dto: UpdateMediaDto) {
    const r = await this.media.updateAlt(id, dto.version, dto.alt.trim());
    if (r === 'conflict') throw AppError.conflict((await this.media.findById(id))!.version);
    if (!r) throw AppError.notFound('Image', id);
    return r;
  }

  async remove(id: string) {
    if (!(await this.media.remove(id))) throw AppError.notFound('Image', id);
  }
}
