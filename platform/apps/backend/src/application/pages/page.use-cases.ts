import { Inject, Injectable } from '@nestjs/common';
import type { PageDocument } from '@nxtgen/shared-types';
import { PagePolicy, pagePath, pageStatus, type Page } from '../../domain/pages/page';
import type { PageRepository } from '../../domain/pages/page.repository';
import { REPOSITORIES } from '../../domain/shared/repository';
import { ENV, type Env } from '../../shared/config/env';
import { AppError } from '../../shared/errors/app-error';
import { currentActor } from '../shared/current-actor';
import { unwrap } from '../shared/optimistic-lock';
import { sanitizePageDocument } from '../shared/rich-text';
import { PreviewTokens } from '../preview/preview-tokens';
import type { CreatePageDto, PublishPageDto, RenamePageDto } from './pages.dto';

/**
 * WordPress-style page editing: edits go to the draft; Publish copies the draft live and records a
 * revision; any revision can be restored into the draft. Documents are validated by the controller
 * (ZodBody(pageDocumentSchema)) and sanitised here before storage.
 */
@Injectable()
export class PageUseCases {
  constructor(
    @Inject(REPOSITORIES.pages) private readonly pages: PageRepository,
    @Inject(ENV) private readonly env: Env,
    private readonly previews: PreviewTokens,
  ) {}

  private summary(p: Page) {
    return {
      id: p.id,
      slug: p.slug,
      path: pagePath(p.slug),
      kind: p.kind,
      title: p.draft.title,
      status: pageStatus(p),
      blockCount: p.draft.blocks.length,
      publishedAt: p.publishedAt,
      updatedAt: p.updatedAt,
      version: p.version,
    };
  }

  async list() {
    return (await this.pages.list()).map((p) => this.summary(p));
  }

  async get(id: string) {
    const p = await this.require(id);
    return { ...this.summary(p), draft: p.draft, published: p.published };
  }

  async create(dto: CreatePageDto) {
    PagePolicy.assertSlugAvailable(dto.slug);
    if (await this.pages.slugTaken(dto.slug))
      throw new AppError('DUPLICATE', `A page at /${dto.slug} already exists`, {
        fields: { slug: ['Already in use'] },
      });
    const draft: PageDocument = {
      title: dto.title,
      seo: { noindex: false },
      blocks: [
        {
          id: 'hero-1',
          type: 'page_hero',
          hidden: false,
          title: dto.title,
          body: '',
          tone: 'light',
          showActions: true,
          showServiceChips: false,
        },
      ],
    };
    return this.summary(await this.pages.create({ slug: dto.slug, kind: 'custom', draft }));
  }

  /** Autosave target: replaces the draft document. */
  async saveDraft(id: string, version: number, doc: PageDocument) {
    const p = unwrap(await this.pages.update(id, version, { draft: sanitizePageDocument(doc) }), 'Page', id);
    return { ...this.summary(p), draft: p.draft, published: p.published };
  }

  async publish(id: string, dto: PublishPageDto) {
    const page = await this.require(id);
    PagePolicy.assertPublishable(page);
    const p = unwrap(
      await this.pages.update(id, dto.version, {
        published: page.draft,
        publishedAt: new Date(),
        publishedBy: currentActor().id,
      }),
      'Page',
      id,
    );
    await this.pages.addRevision(id, page.draft, dto.note?.trim() || 'Published');
    return this.summary(p);
  }

  async unpublish(id: string, version: number) {
    PagePolicy.assertCustom(await this.require(id), 'unpublished');
    return this.summary(
      unwrap(await this.pages.update(id, version, { published: null, publishedAt: null }), 'Page', id),
    );
  }

  /** Throws away unpublished edits. */
  async discardDraft(id: string, version: number) {
    const page = await this.require(id);
    if (!page.published)
      throw new AppError('VALIDATION_FAILED', 'This page has never been published, so there is nothing to go back to');
    const p = unwrap(await this.pages.update(id, version, { draft: page.published }), 'Page', id);
    return { ...this.summary(p), draft: p.draft, published: p.published };
  }

  revisions(id: string) {
    return this.pages.listRevisions(id);
  }

  /** Loads an old revision into the draft (not live until published). */
  async restoreRevision(id: string, revisionNo: number, version: number) {
    const rev = await this.pages.findRevision(id, revisionNo);
    if (!rev?.doc) throw AppError.notFound('Revision', String(revisionNo));
    const p = unwrap(await this.pages.update(id, version, { draft: rev.doc }), 'Page', id);
    return { ...this.summary(p), draft: p.draft, published: p.published };
  }

  async rename(id: string, dto: RenamePageDto) {
    PagePolicy.assertCustom(await this.require(id), 'renamed');
    PagePolicy.assertSlugAvailable(dto.slug);
    if (await this.pages.slugTaken(dto.slug, id))
      throw new AppError('DUPLICATE', `A page at /${dto.slug} already exists`, {
        fields: { slug: ['Already in use'] },
      });
    return this.summary(unwrap(await this.pages.update(id, dto.version, { slug: dto.slug }), 'Page', id));
  }

  async remove(id: string, version: number) {
    PagePolicy.assertCustom(await this.require(id), 'deleted');
    unwrap(await this.pages.update(id, version, { deletedAt: new Date(), published: null }), 'Page', id);
  }

  async previewLink(id: string) {
    const page = await this.require(id);
    const { token, expiresAt } = this.previews.issue('page', page.slug);
    const url = `${this.env.SITE_URL}/api/preview?kind=page&slug=${encodeURIComponent(page.slug)}&token=${encodeURIComponent(token)}`;
    return { url, expiresAt };
  }

  private async require(id: string): Promise<Page> {
    const p = await this.pages.findById(id);
    if (!p) throw AppError.notFound('Page', id);
    return p;
  }
}
