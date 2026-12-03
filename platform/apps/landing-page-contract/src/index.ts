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
export * from './client';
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
  FileAnswer,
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
