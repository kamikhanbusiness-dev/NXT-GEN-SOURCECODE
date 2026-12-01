/**
 * Typed client for the NXTGEN API, generated from the backend's OpenAPI spec.
 *
 *   import { createLandingClient } from '@nxtgen/landing-page-contract';
 *   const api = createLandingClient({ baseUrl: process.env.NXTGEN_API_URL! });
 *   const services = await api.services();             // typed PublicServiceSummary[]
 *
 * In Next.js server components pass `next` options for ISR / tag revalidation:
 *   const api = createLandingClient({ baseUrl, fetchInit: { next: { revalidate: 60, tags: ['nxtgen'] } } });
 *
 * Regenerate after backend changes: `pnpm contract:generate` (CI fails if the committed spec drifts).
 */
import createClient, { type Client } from 'openapi-fetch';
import type { ApiErrorEnvelope, Answers } from '@nxtgen/shared-types';
import type { components, paths } from './schema';

export type { paths, components } from './schema';
export {
  validateSubmission,
  visibleFieldKeys,
  formatMoney,
  parsePageForRender,
  splitEmphasis,
  stripEmphasis,
  phoneHref,
  readingMinutes,
  quoteEstimatorSchema,
  withContentDefaults,
  DEFAULT_SITE_CONTENT,
  calculateEstimate,
  roomLoadWatts,
  sizeUnits,
  buildQuoteRequestSchema,
  contactNeedsEither,
  formatRange,
  formatGBP,
  toMetres,
  fromMetres,
  UNIT_SIZES_KW,
} from '@nxtgen/shared-types';
export type {
  FormSchema,
  FieldDefinition,
  PublishedForm,
  Answers,
  ApiErrorEnvelope,
  Block,
  BlockType,
  BlockMedia,
  Cta,
  PageDocument,
  Seo,
  SiteSettings,
  MenuItem,
  QuoteEstimator,
  PriceRange,
  SiteContent,
  Estimate,
  EstimateInput,
  QuoteRequest,
  QuoteForm,
  FieldMode,
  LengthUnit,
  Range,
} from '@nxtgen/shared-types';

type S = components['schemas'];
type QuoteEstimatorData = import('@nxtgen/shared-types').QuoteEstimator;
export type PublicPage = S['PublicPageResponse'];
export type PublicLayout = S['PublicLayoutResponse'];
export type PublicPost = S['PublicPost'];
export type PublicPostPage = S['PublicPostPage'];
export type SitemapEntry = S['SitemapEntry'];
export type RedirectRule = S['RedirectRule'];
export type PublicServiceSummary = S['PublicServiceSummary'];
export type PublicServiceDetail = S['PublicServiceDetail'];
export type PublicArea = S['PublicArea'];
export type PublicAreaDetail = S['PublicAreaDetail'];
export type PublicTestimonial = S['PublicTestimonial'];
export type PublicStatistic = S['PublicStatistic'];
export type PublicFaqs = S['PublicFaqsResponse'];
export type SubmissionReceipt = S['SubmissionReceiptResponse'];
export type BookingReceipt = S['BookingReceiptResponse'];

/** Thrown for non-2xx responses; carries the API error envelope. */
export class NxtgenApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: ApiErrorEnvelope | undefined,
  ) {
    super(body?.error.message ?? `API request failed with ${status}`);
    this.name = 'NxtgenApiError';
  }
  get code() {
    return this.body?.error.code;
  }
  /** Field errors (VALIDATION_FAILED) keyed by field/answer key */
  get fieldErrors(): Record<string, string[]> {
    return (this.body?.error.details?.fields as Record<string, string[]>) ?? {};
  }
}

export interface LandingClientOptions {
  baseUrl: string;
  /** Extra fetch init merged into every request (e.g. Next.js `next: { revalidate, tags }`) */
  fetchInit?: RequestInit & { next?: { revalidate?: number | false; tags?: string[] } };
  fetch?: typeof fetch;
}

async function unwrap<T>(p: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  const { data, error, response } = await p;
  if (error !== undefined || !response.ok)
    throw new NxtgenApiError(response.status, error as ApiErrorEnvelope | undefined);
  return data as T;
}

export function createLandingClient(opts: LandingClientOptions) {
  const raw: Client<paths> = createClient<paths>({
    baseUrl: opts.baseUrl.replace(/\/$/, ''),
    fetch: opts.fetch,
    ...(opts.fetchInit as object),
  });

  return {
    /** Low-level typed client for anything not wrapped below */
    raw,
    layout: () => unwrap(raw.GET('/public/v1/layout')),
    page: (slug: string) => unwrap(raw.GET('/public/v1/pages/{slug}', { params: { path: { slug } } })),
    previewPage: (slug: string, token: string) =>
      unwrap(
        raw.GET('/public/v1/preview/pages/{slug}', { params: { path: { slug }, query: { token } }, cache: 'no-store' }),
      ),
    posts: (page = 1, pageSize = 12, category?: string) =>
      unwrap(raw.GET('/public/v1/posts', { params: { query: { page, pageSize, category } } })),
    post: (slug: string) => unwrap(raw.GET('/public/v1/posts/{slug}', { params: { path: { slug } } })),
    previewPost: (slug: string, token: string) =>
      unwrap(
        raw.GET('/public/v1/preview/posts/{slug}', { params: { path: { slug }, query: { token } }, cache: 'no-store' }),
      ),
    redirects: () => unwrap(raw.GET('/public/v1/redirects')),
    sitemap: () => unwrap(raw.GET('/public/v1/sitemap')),
    services: () => unwrap(raw.GET('/public/v1/services')),
    service: (slug: string) => unwrap(raw.GET('/public/v1/services/{slug}', { params: { path: { slug } } })),
    areas: () => unwrap(raw.GET('/public/v1/areas')),
    area: (slug: string) => unwrap(raw.GET('/public/v1/areas/{slug}', { params: { path: { slug } } })),
    testimonials: (featured = false) => unwrap(raw.GET('/public/v1/testimonials', { params: { query: { featured } } })),
    reviews: (page = 1, pageSize = 10) =>
      unwrap(raw.GET('/public/v1/reviews', { params: { query: { page, pageSize } } })),
    reviewSummary: () => unwrap(raw.GET('/public/v1/reviews/summary')),
    faqs: (q?: string, category?: string) => unwrap(raw.GET('/public/v1/faqs', { params: { query: { q, category } } })),
    statistics: () => unwrap(raw.GET('/public/v1/statistics')),
    /** Online quote estimator: labels, £ price ranges and cooling-load rules (QuoteEstimator) */
    /** Website instant quote → quotation (validated + priced on the server). Throws NxtgenApiError with field errors. */
    submitQuoteRequest: (body: Record<string, unknown>) => unwrap(raw.POST('/public/v1/quote-requests', { body })),
    /** "Email me my estimate": server re-prices the answers and emails the visitor a fixed template. */
    emailEstimate: (body: Record<string, unknown>) =>
      unwrap(raw.POST('/public/v1/quote-requests/email-estimate', { body })),
    quoteEstimator: async () =>
      (await unwrap(raw.GET('/public/v1/quote-estimator'))).data as unknown as QuoteEstimatorData,
    form: (key: string) => unwrap(raw.GET('/public/v1/forms/{key}', { params: { path: { key } } })),

    /** Validate client-side first with `validateSubmission(form.schema, answers)` for instant feedback. */
    submitForm: (
      key: string,
      body: {
        versionId: string;
        answers: Answers;
        startedAt?: number;
        website?: string;
        captchaToken?: string;
        attribution?: Record<string, string>;
      },
    ) =>
      unwrap(
        raw.POST('/public/v1/forms/{key}/submissions', {
          params: { path: { key } },
          body: body as S['SubmitFormDto'],
          cache: 'no-store',
        }),
      ),
    /**
     * Uploads one file for a `file` field and returns the FileAnswer to put in `answers[fieldKey]` (as an array).
     * Flow: ask the API for a signed URL (checks type/size against the published field) → PUT bytes to storage.
     */
    uploadFile: async (
      key: string,
      input: { versionId: string; fieldKey: string; file: File | Blob; fileName: string },
    ) => {
      const mime = input.file.type || 'application/octet-stream';
      const ticket = await unwrap(
        raw.POST('/public/v1/forms/{key}/uploads', {
          params: { path: { key } },
          body: {
            versionId: input.versionId,
            fieldKey: input.fieldKey,
            fileName: input.fileName,
            mime,
            size: input.file.size,
          },
          cache: 'no-store',
        }),
      );
      const put = await (opts.fetch ?? fetch)(ticket.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': mime, 'x-upsert': 'false' },
        body: input.file,
      });
      if (!put.ok)
        throw new NxtgenApiError(put.status, {
          error: { code: 'INTERNAL', message: 'Upload failed. Please try again.' },
        });
      return { path: ticket.path, name: input.fileName, size: input.file.size, mime };
    },
    availability: (query: { service: string; from: string; to: string; tz?: string }) =>
      unwrap(raw.GET('/public/v1/availability', { params: { query }, cache: 'no-store' })),
    book: (body: S['BookAppointmentDto']) => unwrap(raw.POST('/public/v1/bookings', { body, cache: 'no-store' })),
    cancelBooking: (reference: string, body: S['ManageBookingDto']) =>
      unwrap(
        raw.POST('/public/v1/bookings/{reference}/cancel', {
          params: { path: { reference } },
          body,
          cache: 'no-store',
        }),
      ),
    submitReview: (body: S['PublicReviewDto']) => unwrap(raw.POST('/public/v1/reviews', { body, cache: 'no-store' })),
    submitLead: (body: S['PublicLeadDto']) => unwrap(raw.POST('/public/v1/leads', { body, cache: 'no-store' })),
  };
}

export type LandingClient = ReturnType<typeof createLandingClient>;
