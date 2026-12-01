import { Inject, Injectable } from '@nestjs/common';
import { readingMinutes, type PostInput } from '@nxtgen/shared-types';
import { PostPolicy, type Post } from '../../domain/posts/post';
import type { PostRepository } from '../../domain/posts/post.repository';
import { REPOSITORIES } from '../../domain/shared/repository';
import { ENV, type Env } from '../../shared/config/env';
import { AppError } from '../../shared/errors/app-error';
import { safeSort, toPage } from '../../shared/pagination/pagination';
import { PORTS } from '../ports/port.tokens';
import type { Clock } from '../ports/clock.port';
import { unwrap } from '../shared/optimistic-lock';
import { sanitizeRichText } from '../shared/rich-text';
import { PreviewTokens } from '../preview/preview-tokens';
import type { ListPostsQueryDto, PublishPostDto } from './posts.dto';

const SORTABLE = ['updated_at', 'published_at', 'title', 'status'] as const;

export const withReading = (p: Post) => ({ ...p, readingMinutes: readingMinutes(p.body) });

@Injectable()
export class PostUseCases {
  constructor(
    @Inject(REPOSITORIES.posts) private readonly posts: PostRepository,
    @Inject(PORTS.clock) private readonly clock: Clock,
    @Inject(ENV) private readonly env: Env,
    private readonly previews: PreviewTokens,
  ) {}

  async list(q: ListPostsQueryDto) {
    const { items, total } = await this.posts.list(
      { q: q.q, status: q.status },
      {
        page: q.page,
        pageSize: q.pageSize,
        sort: safeSort(q.sort, SORTABLE, 'updated_at'),
        dir: q.sort ? q.dir : 'desc',
      },
    );
    return toPage(items.map(withReading), total, q.page, q.pageSize);
  }

  async get(id: string) {
    return withReading(await this.require(id));
  }

  async create(input: PostInput) {
    if (await this.posts.slugTaken(input.slug))
      throw new AppError('DUPLICATE', `An article at /blog/${input.slug} already exists`, {
        fields: { slug: ['Already in use'] },
      });
    return withReading(
      await this.posts.create({
        ...input,
        body: sanitizeRichText(input.body),
        coverUrl: input.coverUrl ?? null,
        status: 'draft',
      }),
    );
  }

  async update(id: string, version: number, input: PostInput) {
    if (await this.posts.slugTaken(input.slug, id))
      throw new AppError('DUPLICATE', `An article at /blog/${input.slug} already exists`, {
        fields: { slug: ['Already in use'] },
      });
    return withReading(
      unwrap(
        await this.posts.update(id, version, {
          ...input,
          body: sanitizeRichText(input.body),
          coverUrl: input.coverUrl ?? null,
        }),
        'Article',
        id,
      ),
    );
  }

  async publish(id: string, dto: PublishPostDto) {
    const post = await this.require(id);
    const at = dto.publishAt ? new Date(dto.publishAt) : undefined;
    const next = PostPolicy.publish(post, at, this.clock.now());
    return withReading(unwrap(await this.posts.update(id, dto.version, next), 'Article', id));
  }

  async unpublish(id: string, version: number) {
    return withReading(
      unwrap(await this.posts.update(id, version, { status: 'draft', publishedAt: null }), 'Article', id),
    );
  }

  async remove(id: string, version: number) {
    unwrap(await this.posts.update(id, version, { deletedAt: this.clock.now(), status: 'archived' }), 'Article', id);
  }

  async previewLink(id: string) {
    const post = await this.require(id);
    const { token, expiresAt } = this.previews.issue('post', post.slug);
    return {
      url: `${this.env.SITE_URL}/api/preview?kind=post&slug=${encodeURIComponent(post.slug)}&token=${encodeURIComponent(token)}`,
      expiresAt,
    };
  }

  private async require(id: string): Promise<Post> {
    const p = await this.posts.findById(id);
    if (!p) throw AppError.notFound('Article', id);
    return p;
  }
}
