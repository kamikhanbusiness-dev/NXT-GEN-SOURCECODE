import { ApiProperty } from '@nestjs/swagger';
import { PRICE_UNITS, SCENE_NAMES, type PriceUnit } from '@nxtgen/shared-types';

/** Response shapes of /public/v1 reads: the landing-page contract. */

export class PublicSeo {
  title?: string;
  description?: string;
  canonical?: string;
  ogImage?: string;
  noindex?: boolean;
}

export class PublicPageResponse {
  slug!: string;
  /** Site-relative URL of the page (home = "/") */
  path!: string;
  title!: string;
  @ApiProperty({ type: PublicSeo }) seo!: PublicSeo;
  /** Ordered blocks; shape per type is defined by blockSchema in @nxtgen/shared-types */
  @ApiProperty({ type: 'array', items: { type: 'object', additionalProperties: true } }) blocks!: Record<
    string,
    unknown
  >[];
  publishedAt!: string | null;
  updatedAt!: string;
}

export class PublicMedia {
  url!: string;
  alt!: string;
  @ApiProperty({ enum: ['image', 'video'] }) kind!: 'image' | 'video';
}

export class PublicCategoryRef {
  slug!: string;
  name!: string;
}

export class PublicServiceSummary {
  slug!: string;
  name!: string;
  summary!: string;
  description!: string;
  /** Built-in illustration used next to this service */
  @ApiProperty({ enum: SCENE_NAMES }) scene!: (typeof SCENE_NAMES)[number];
  icon!: string | null;
  @ApiProperty({ type: [PublicMedia] }) media!: PublicMedia[];
  benefits!: string[];
  isFeatured!: boolean;
  @ApiProperty({ type: PublicCategoryRef, nullable: true }) category!: PublicCategoryRef | null;
  /** Lowest current price in minor units (pence) */
  fromPriceMinor!: number | null;
  currency!: string;
}

export class PublicPricingTier {
  tierCode!: string;
  name!: string;
  description!: string;
  currency!: string;
  @ApiProperty({ enum: PRICE_UNITS }) unit!: PriceUnit;
  amountMinor!: number;
  maxAmountMinor!: number | null;
  features!: string[];
  isDefault!: boolean;
}

export class PublicOffer {
  name!: string;
  @ApiProperty({ enum: ['percent', 'fixed'] }) kind!: 'percent' | 'fixed';
  /** percent, or minor units for fixed */
  value!: number;
  validTo!: string | null;
}

export class PublicAreaRef {
  slug!: string;
  name!: string;
  leadTimeDays!: number;
}

export class PublicFaqItem {
  question!: string;
  answer!: string;
}

export class PublicServiceDetail {
  slug!: string;
  name!: string;
  summary!: string;
  description!: string;
  icon!: string | null;
  @ApiProperty({ type: [PublicMedia] }) media!: PublicMedia[];
  benefits!: string[];
  @ApiProperty({ type: PublicSeo }) seo!: PublicSeo;
  @ApiProperty({ type: [PublicPricingTier] }) pricing!: PublicPricingTier[];
  @ApiProperty({ type: [PublicOffer] }) offers!: PublicOffer[];
  @ApiProperty({ type: [PublicAreaRef] }) areas!: PublicAreaRef[];
  @ApiProperty({ type: [PublicFaqItem] }) faqs!: PublicFaqItem[];
}

export class PublicArea {
  id!: string;
  parentId!: string | null;
  kind!: string;
  name!: string;
  slug!: string;
  postcodePrefixes!: string[];
  intro!: string;
  driveTime!: string;
  highlights!: string[];
  /** SEO → noindex: the page works, but is left out of menus, the footer, area lists and the sitemap */
  noindex!: boolean;
}

export class PublicAreaService {
  slug!: string;
  name!: string;
  summary!: string;
  icon!: string | null;
  leadTimeDays!: number;
}

export class PublicAreaDetail {
  slug!: string;
  name!: string;
  kind!: string;
  intro!: string;
  postcodePrefixes!: string[];
  @ApiProperty({ type: PublicSeo }) seo!: PublicSeo;
  @ApiProperty({ type: [PublicAreaService] }) services!: PublicAreaService[];
}

export class PublicTestimonial {
  authorName!: string;
  authorTitle!: string;
  company!: string;
  location!: string;
  avatarUrl!: string | null;
  quote!: string;
  rating!: number | null;
  isFeatured!: boolean;
}

export class PublicProjectImage {
  url!: string;
  alt!: string;
  width!: number | null;
  height!: number | null;
  /** Point to keep in view when cropped (0–100, % from the left) */
  focalX!: number;
  /** Point to keep in view when cropped (0–100, % from the top) */
  focalY!: number;
}

export class PublicProjectService {
  slug!: string;
  name!: string;
}

export class PublicProjectArea {
  slug!: string;
  name!: string;
}

export class PublicProject {
  slug!: string;
  title!: string;
  summary!: string;
  description!: string;
  category!: string;
  location!: string;
  systemDetails!: string;
  /** YYYY-MM-DD */
  completedOn!: string | null;
  isFeatured!: boolean;
  @ApiProperty({ type: PublicProjectService, nullable: true }) service!: PublicProjectService | null;
  /** Service areas whose local page lists this project */
  @ApiProperty({ type: [PublicProjectArea] }) areas!: PublicProjectArea[];
  /** Ordered gallery; the first photo is the cover */
  @ApiProperty({ type: [PublicProjectImage] }) images!: PublicProjectImage[];
  updatedAt!: string;
}

export class PublicReview {
  id!: string;
  authorName!: string;
  authorLocation!: string;
  rating!: number;
  title!: string;
  body!: string;
  source!: string;
  submittedAt!: string;
}

export class PublicReviewPage {
  @ApiProperty({ type: [PublicReview] }) items!: PublicReview[];
  page!: number;
  pageSize!: number;
  total!: number;
  totalPages!: number;
}

export class PublicReviewSummary {
  count!: number;
  average!: number | null;
  @ApiProperty({ type: 'object', additionalProperties: { type: 'number' }, example: { 5: 10, 4: 2, 3: 0, 2: 0, 1: 0 } })
  distribution!: Record<string, number>;
}

export class PublicFaqEntry {
  id!: string;
  question!: string;
  answer!: string;
}
export class PublicFaqCategory {
  slug!: string;
  name!: string;
  @ApiProperty({ type: [PublicFaqEntry] }) items!: PublicFaqEntry[];
}
export class PublicFaqsResponse {
  @ApiProperty({ type: [PublicFaqCategory] }) categories!: PublicFaqCategory[];
}

export class PublicStatistic {
  key!: string;
  label!: string;
  value!: number | null;
  prefix!: string;
  suffix!: string;
  decimals!: number;
}

export class ReceivedResponse {
  @ApiProperty({ enum: [true] }) received!: true;
}

// ---------------------------------------------------------------- CMS (layout, posts, sitemap)

export class PublicNavService {
  slug!: string;
  name!: string;
  icon!: string | null;
  summary!: string;
}
export class PublicNavArea {
  slug!: string;
  name!: string;
}
export class PublicNav {
  @ApiProperty({ type: [PublicNavService] }) services!: PublicNavService[];
  @ApiProperty({ type: [PublicNavArea] }) areas!: PublicNavArea[];
}
export class PublicLayoutResponse {
  /** SiteSettings (siteSettingsSchema in @nxtgen/shared-types) */
  @ApiProperty({ type: 'object', additionalProperties: true }) settings!: Record<string, unknown>;
  /** header, topbar, footer: MenuItem[] */
  @ApiProperty({ type: 'object', additionalProperties: { type: 'array', items: { type: 'object' } } }) menus!: Record<
    string,
    unknown[]
  >;
  @ApiProperty({ type: PublicNav }) nav!: PublicNav;
}

export class PublicPost {
  slug!: string;
  title!: string;
  excerpt!: string;
  /** Sanitised HTML */
  body!: string;
  coverUrl!: string | null;
  coverAlt!: string;
  category!: string;
  tags!: string[];
  authorName!: string;
  publishedAt!: Date | null;
  updatedAt!: Date;
  readingMinutes!: number;
  @ApiProperty({ type: PublicSeo }) seo!: PublicSeo;
}
export class PublicPostPage {
  @ApiProperty({ type: [PublicPost] }) items!: PublicPost[];
  page!: number;
  pageSize!: number;
  total!: number;
  totalPages!: number;
}

export class SitemapEntry {
  /** Site-relative path */
  path!: string;
  lastModified!: string;
  priority!: number;
}

export class RedirectRule {
  from!: string;
  to!: string;
  status!: number;
}

export class PublicQuoteEstimator {
  /** QuoteEstimator (quoteEstimatorSchema in @nxtgen/shared-types): labels, [min, max] prices in £, multipliers */
  @ApiProperty({ type: 'object', additionalProperties: true }) data!: Record<string, unknown>;
}
