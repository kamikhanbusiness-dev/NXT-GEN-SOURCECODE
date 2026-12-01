import { Client } from 'openapi-fetch';
import { z } from 'zod';

/** Error envelope, error codes and pagination shapes used by every endpoint. */
declare const ERROR_CODES: readonly ["VALIDATION_FAILED", "UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "VERSION_CONFLICT", "DUPLICATE", "SERVICE_IN_USE", "PRICING_PERIOD_OVERLAP", "INVALID_TRANSITION", "FORM_VERSION_STALE", "FORM_NOT_PUBLISHED", "FORM_DEFINITION_INVALID", "FIELD_KEY_LOCKED", "SLOT_UNAVAILABLE", "WITHIN_CUTOFF", "SPAM_REJECTED", "RATE_LIMITED", "INTERNAL"];
type ErrorCode = (typeof ERROR_CODES)[number];
interface ApiErrorBody {
    code: ErrorCode;
    message: string;
    /** e.g. { fields: { "email": ["must be an email"] } } or { currentVersion: 4 } */
    details?: Record<string, unknown>;
    requestId?: string;
}
interface ApiErrorEnvelope {
    error: ApiErrorBody;
}

declare function formatMoney(minor: number, currency?: string, locale?: string): string;

/**
 * Dynamic quotation form schema. A published `quotation_form_versions.schema`
 * is exactly a `FormSchema`. The landing page renders it; the backend validates
 * submissions against it with `validateSubmission` (./validate.ts).
 */
declare const FIELD_TYPES: readonly ["text", "textarea", "email", "phone", "number", "select", "multi_select", "radio", "checkbox", "date", "file", "postcode"];
type FieldType = (typeof FIELD_TYPES)[number];
declare const FIELD_MAPPINGS: readonly ["customer_name", "email", "phone", "postcode", "service_id", "area_id", "message"];
type FieldMapping = (typeof FIELD_MAPPINGS)[number];
interface FieldOption {
    value: string;
    label: string;
}
interface FieldValidation {
    required?: boolean;
    /** number: inclusive bounds */
    min?: number;
    max?: number;
    step?: number;
    /** text-like */
    minLength?: number;
    maxLength?: number;
    /** JS regex source, without slashes; anchored automatically */
    pattern?: string;
    patternMessage?: string;
    /** multi_select */
    minSelected?: number;
    maxSelected?: number;
    /** date: ISO date (YYYY-MM-DD) or the keyword "today" */
    minDate?: string;
    maxDate?: string;
    /** file */
    maxFiles?: number;
    maxFileSizeMb?: number;
    accept?: string[];
}
declare const CONDITION_OPS: readonly ["eq", "neq", "in", "not_in", "gt", "gte", "lt", "lte", "truthy", "falsy"];
type ConditionOp = (typeof CONDITION_OPS)[number];
interface ConditionRule {
    /** key of an earlier field */
    field: string;
    op: ConditionOp;
    value?: string | number | boolean | (string | number)[];
}
interface FieldConditions {
    mode: 'all' | 'any';
    rules: ConditionRule[];
}
interface FieldDefinition {
    key: string;
    label: string;
    type: FieldType;
    placeholder?: string;
    helpText?: string;
    options?: FieldOption[];
    validation: FieldValidation;
    /** Field shows (and is validated) only when conditions pass. */
    conditions?: FieldConditions | null;
    mapsTo?: FieldMapping | null;
    width?: 'full' | 'half';
}
interface FormSchema {
    formKey: string;
    versionNo: number;
    title: string;
    description?: string;
    successMessage?: string;
    fields: FieldDefinition[];
}
/** Uploaded file reference (files go to storage first; answers hold references). */
interface FileAnswer {
    path: string;
    name: string;
    size: number;
    mime: string;
}
type AnswerValue = string | number | boolean | string[] | FileAnswer[] | null;
type Answers = Record<string, AnswerValue | undefined>;
/** Public form payload served to the landing page. */
interface PublishedForm {
    formId: string;
    versionId: string;
    publishedAt: string;
    schema: FormSchema;
}

type FieldErrors = Record<string, string[]>;
interface SubmissionResult {
    valid: boolean;
    /** Cleaned + coerced answers for visible fields only. Hidden and unknown keys are dropped. */
    values: Record<string, AnswerValue>;
    errors: FieldErrors;
    /** Keys sent by the client that the schema doesn't know (useful for debugging stale clients). */
    unknownKeys: string[];
}
interface ValidateOptions {
    /** Today's date (YYYY-MM-DD) in the business timezone; resolves `"today"` in min/maxDate. */
    today?: string;
}
/**
 * Returns the set of visible field keys. Evaluated in field order, and a rule that
 * references a hidden field sees `undefined`, so hiding cascades correctly.
 */
declare function visibleFieldKeys(schema: Pick<FormSchema, 'fields'>, answers: Answers): Set<string>;
/** Validates answers against a published schema. Authoritative on the server. */
declare function validateSubmission(schema: FormSchema, answers: Answers, opts?: ValidateOptions): SubmissionResult;

/**
 * Website content model: pages are ordered lists of typed blocks (WordPress "Gutenberg"-style).
 *
 * These Zod schemas are the single source of truth used by:
 *  - the API (validates every save/publish),
 *  - the admin portal (forms + inline validation),
 *  - the website (safe parsing; an invalid block is skipped instead of breaking the page).
 *
 * Text conventions for admins:
 *  - Titles may wrap words in *asterisks* to highlight them in the brand red: "Why Nottingham Chooses *NXTGEN*".
 *  - `body` fields are rich text (HTML), sanitised by the API before storage.
 */

declare const ICON_NAMES: readonly ["phone", "mail", "check", "checkCircle", "arrowRight", "snowflake", "wrench", "gauge", "shield", "star", "clock", "mapPin", "home", "building", "thermometer", "sun", "users", "calendar", "award", "leaf", "wind", "pound", "info", "sparkles", "ruler", "server", "quote", "engineer", "trophy", "globe", "card", "briefcase", "chat"];
declare const ctaSchema: z.ZodObject<{
    label: z.ZodString;
    href: z.ZodString;
    variant: z.ZodDefault<z.ZodEnum<{
        primary: "primary";
        secondary: "secondary";
        dark: "dark";
    }>>;
}, z.core.$strip>;
type Cta = z.infer<typeof ctaSchema>;
/** Picture for a block: one of the built-in illustrations, or an uploaded image (alt text required for SEO/a11y). */
declare const mediaSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    kind: z.ZodLiteral<"scene">;
    name: z.ZodEnum<{
        remote: "remote";
        angled: "angled";
        outdoor: "outdoor";
        service: "service";
        van: "van";
        office: "office";
    }>;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"map">;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"illustration">;
    name: z.ZodString;
    alt: z.ZodString;
}, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"image">;
    url: z.ZodString;
    alt: z.ZodString;
    width: z.ZodOptional<z.ZodNumber>;
    height: z.ZodOptional<z.ZodNumber>;
}, z.core.$strip>], "kind">;
type BlockMedia = z.infer<typeof mediaSchema>;
declare const blockSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    type: z.ZodLiteral<"hero">;
    eyebrow: z.ZodString;
    title: z.ZodString;
    ctas: z.ZodArray<z.ZodObject<{
        label: z.ZodString;
        href: z.ZodString;
        variant: z.ZodDefault<z.ZodEnum<{
            primary: "primary";
            secondary: "secondary";
            dark: "dark";
        }>>;
    }, z.core.$strip>>;
    showRating: z.ZodDefault<z.ZodBoolean>;
    trustLine: z.ZodString;
    id: z.ZodString;
    hidden: z.ZodDefault<z.ZodBoolean>;
    anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
}, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"page_hero">;
    title: z.ZodString;
    body: z.ZodString;
    media: z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
        kind: z.ZodLiteral<"scene">;
        name: z.ZodEnum<{
            remote: "remote";
            angled: "angled";
            outdoor: "outdoor";
            service: "service";
            van: "van";
            office: "office";
        }>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"map">;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"illustration">;
        name: z.ZodString;
        alt: z.ZodString;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"image">;
        url: z.ZodString;
        alt: z.ZodString;
        width: z.ZodOptional<z.ZodNumber>;
        height: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>], "kind">>;
    tone: z.ZodDefault<z.ZodEnum<{
        ice: "ice";
        light: "light";
    }>>;
    showActions: z.ZodDefault<z.ZodBoolean>;
    showServiceChips: z.ZodDefault<z.ZodBoolean>;
    id: z.ZodString;
    hidden: z.ZodDefault<z.ZodBoolean>;
    anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
}, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"service_details">;
    id: z.ZodString;
    hidden: z.ZodDefault<z.ZodBoolean>;
    anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
}, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"split">;
    title: z.ZodString;
    body: z.ZodString;
    media: z.ZodDiscriminatedUnion<[z.ZodObject<{
        kind: z.ZodLiteral<"scene">;
        name: z.ZodEnum<{
            remote: "remote";
            angled: "angled";
            outdoor: "outdoor";
            service: "service";
            van: "van";
            office: "office";
        }>;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"map">;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"illustration">;
        name: z.ZodString;
        alt: z.ZodString;
    }, z.core.$strip>, z.ZodObject<{
        kind: z.ZodLiteral<"image">;
        url: z.ZodString;
        alt: z.ZodString;
        width: z.ZodOptional<z.ZodNumber>;
        height: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>], "kind">;
    reverse: z.ZodDefault<z.ZodBoolean>;
    background: z.ZodDefault<z.ZodEnum<{
        white: "white";
        ice: "ice";
        grey: "grey";
        brand: "brand";
        navy: "navy";
    }>>;
    showActions: z.ZodDefault<z.ZodBoolean>;
    showAccreditations: z.ZodDefault<z.ZodBoolean>;
    id: z.ZodString;
    hidden: z.ZodDefault<z.ZodBoolean>;
    anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
}, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"quick_quiz">;
    badges: z.ZodArray<z.ZodString>;
    title: z.ZodString;
    intro: z.ZodString;
    options: z.ZodArray<z.ZodObject<{
        size: z.ZodEnum<{
            small: "small";
            medium: "medium";
            large: "large";
        }>;
        label: z.ZodString;
        detail: z.ZodString;
        icon: z.ZodEnum<{
            phone: "phone";
            mail: "mail";
            check: "check";
            checkCircle: "checkCircle";
            arrowRight: "arrowRight";
            snowflake: "snowflake";
            wrench: "wrench";
            gauge: "gauge";
            shield: "shield";
            star: "star";
            clock: "clock";
            mapPin: "mapPin";
            home: "home";
            building: "building";
            thermometer: "thermometer";
            sun: "sun";
            users: "users";
            calendar: "calendar";
            award: "award";
            leaf: "leaf";
            wind: "wind";
            pound: "pound";
            info: "info";
            sparkles: "sparkles";
            ruler: "ruler";
            server: "server";
            quote: "quote";
            engineer: "engineer";
            trophy: "trophy";
            globe: "globe";
            card: "card";
            briefcase: "briefcase";
            chat: "chat";
        }>;
    }, z.core.$strip>>;
    id: z.ZodString;
    hidden: z.ZodDefault<z.ZodBoolean>;
    anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
}, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"features">;
    title: z.ZodString;
    items: z.ZodArray<z.ZodObject<{
        icon: z.ZodEnum<{
            phone: "phone";
            mail: "mail";
            check: "check";
            checkCircle: "checkCircle";
            arrowRight: "arrowRight";
            snowflake: "snowflake";
            wrench: "wrench";
            gauge: "gauge";
            shield: "shield";
            star: "star";
            clock: "clock";
            mapPin: "mapPin";
            home: "home";
            building: "building";
            thermometer: "thermometer";
            sun: "sun";
            users: "users";
            calendar: "calendar";
            award: "award";
            leaf: "leaf";
            wind: "wind";
            pound: "pound";
            info: "info";
            sparkles: "sparkles";
            ruler: "ruler";
            server: "server";
            quote: "quote";
            engineer: "engineer";
            trophy: "trophy";
            globe: "globe";
            card: "card";
            briefcase: "briefcase";
            chat: "chat";
        }>;
        title: z.ZodString;
        text: z.ZodString;
    }, z.core.$strip>>;
    id: z.ZodString;
    hidden: z.ZodDefault<z.ZodBoolean>;
    anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
}, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"process">;
    title: z.ZodString;
    intro: z.ZodString;
    items: z.ZodArray<z.ZodObject<{
        icon: z.ZodEnum<{
            phone: "phone";
            mail: "mail";
            check: "check";
            checkCircle: "checkCircle";
            arrowRight: "arrowRight";
            snowflake: "snowflake";
            wrench: "wrench";
            gauge: "gauge";
            shield: "shield";
            star: "star";
            clock: "clock";
            mapPin: "mapPin";
            home: "home";
            building: "building";
            thermometer: "thermometer";
            sun: "sun";
            users: "users";
            calendar: "calendar";
            award: "award";
            leaf: "leaf";
            wind: "wind";
            pound: "pound";
            info: "info";
            sparkles: "sparkles";
            ruler: "ruler";
            server: "server";
            quote: "quote";
            engineer: "engineer";
            trophy: "trophy";
            globe: "globe";
            card: "card";
            briefcase: "briefcase";
            chat: "chat";
        }>;
        title: z.ZodString;
        text: z.ZodString;
    }, z.core.$strip>>;
    id: z.ZodString;
    hidden: z.ZodDefault<z.ZodBoolean>;
    anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
}, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"stats">;
    id: z.ZodString;
    hidden: z.ZodDefault<z.ZodBoolean>;
    anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
}, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"services">;
    title: z.ZodString;
    intro: z.ZodString;
    featuredOnly: z.ZodDefault<z.ZodBoolean>;
    id: z.ZodString;
    hidden: z.ZodDefault<z.ZodBoolean>;
    anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
}, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"reviews">;
    title: z.ZodString;
    intro: z.ZodString;
    id: z.ZodString;
    hidden: z.ZodDefault<z.ZodBoolean>;
    anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
}, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"faq">;
    title: z.ZodString;
    intro: z.ZodString;
    category: z.ZodOptional<z.ZodString>;
    id: z.ZodString;
    hidden: z.ZodDefault<z.ZodBoolean>;
    anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
}, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"brands">;
    title: z.ZodString;
    items: z.ZodArray<z.ZodString>;
    id: z.ZodString;
    hidden: z.ZodDefault<z.ZodBoolean>;
    anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
}, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"team">;
    title: z.ZodString;
    members: z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        role: z.ZodString;
        photo: z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
            kind: z.ZodLiteral<"scene">;
            name: z.ZodEnum<{
                remote: "remote";
                angled: "angled";
                outdoor: "outdoor";
                service: "service";
                van: "van";
                office: "office";
            }>;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"map">;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"illustration">;
            name: z.ZodString;
            alt: z.ZodString;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"image">;
            url: z.ZodString;
            alt: z.ZodString;
            width: z.ZodOptional<z.ZodNumber>;
            height: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>], "kind">>;
    }, z.core.$strip>>;
    id: z.ZodString;
    hidden: z.ZodDefault<z.ZodBoolean>;
    anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
}, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"cta">;
    title: z.ZodString;
    text: z.ZodString;
    ctas: z.ZodArray<z.ZodObject<{
        label: z.ZodString;
        href: z.ZodString;
        variant: z.ZodDefault<z.ZodEnum<{
            primary: "primary";
            secondary: "secondary";
            dark: "dark";
        }>>;
    }, z.core.$strip>>;
    id: z.ZodString;
    hidden: z.ZodDefault<z.ZodBoolean>;
    anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
}, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"rich_text">;
    title: z.ZodString;
    body: z.ZodString;
    id: z.ZodString;
    hidden: z.ZodDefault<z.ZodBoolean>;
    anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
}, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"areas">;
    title: z.ZodString;
    intro: z.ZodString;
    showMap: z.ZodDefault<z.ZodBoolean>;
    id: z.ZodString;
    hidden: z.ZodDefault<z.ZodBoolean>;
    anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
}, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"contact">;
    title: z.ZodString;
    intro: z.ZodString;
    showForm: z.ZodDefault<z.ZodBoolean>;
    showHours: z.ZodDefault<z.ZodBoolean>;
    id: z.ZodString;
    hidden: z.ZodDefault<z.ZodBoolean>;
    anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
}, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"posts">;
    title: z.ZodString;
    intro: z.ZodString;
    limit: z.ZodDefault<z.ZodNumber>;
    id: z.ZodString;
    hidden: z.ZodDefault<z.ZodBoolean>;
    anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
}, z.core.$strip>], "type">;
type Block = z.infer<typeof blockSchema>;
type BlockType = Block['type'];
declare const seoSchema: z.ZodObject<{
    title: z.ZodOptional<z.ZodString>;
    description: z.ZodOptional<z.ZodString>;
    ogImage: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    canonical: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    noindex: z.ZodDefault<z.ZodBoolean>;
}, z.core.$strip>;
type Seo = z.infer<typeof seoSchema>;
declare const pageDocumentSchema: z.ZodObject<{
    title: z.ZodString;
    seo: z.ZodDefault<z.ZodObject<{
        title: z.ZodOptional<z.ZodString>;
        description: z.ZodOptional<z.ZodString>;
        ogImage: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
        canonical: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
        noindex: z.ZodDefault<z.ZodBoolean>;
    }, z.core.$strip>>;
    blocks: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"hero">;
        eyebrow: z.ZodString;
        title: z.ZodString;
        ctas: z.ZodArray<z.ZodObject<{
            label: z.ZodString;
            href: z.ZodString;
            variant: z.ZodDefault<z.ZodEnum<{
                primary: "primary";
                secondary: "secondary";
                dark: "dark";
            }>>;
        }, z.core.$strip>>;
        showRating: z.ZodDefault<z.ZodBoolean>;
        trustLine: z.ZodString;
        id: z.ZodString;
        hidden: z.ZodDefault<z.ZodBoolean>;
        anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"page_hero">;
        title: z.ZodString;
        body: z.ZodString;
        media: z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
            kind: z.ZodLiteral<"scene">;
            name: z.ZodEnum<{
                remote: "remote";
                angled: "angled";
                outdoor: "outdoor";
                service: "service";
                van: "van";
                office: "office";
            }>;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"map">;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"illustration">;
            name: z.ZodString;
            alt: z.ZodString;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"image">;
            url: z.ZodString;
            alt: z.ZodString;
            width: z.ZodOptional<z.ZodNumber>;
            height: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>], "kind">>;
        tone: z.ZodDefault<z.ZodEnum<{
            ice: "ice";
            light: "light";
        }>>;
        showActions: z.ZodDefault<z.ZodBoolean>;
        showServiceChips: z.ZodDefault<z.ZodBoolean>;
        id: z.ZodString;
        hidden: z.ZodDefault<z.ZodBoolean>;
        anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"service_details">;
        id: z.ZodString;
        hidden: z.ZodDefault<z.ZodBoolean>;
        anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"split">;
        title: z.ZodString;
        body: z.ZodString;
        media: z.ZodDiscriminatedUnion<[z.ZodObject<{
            kind: z.ZodLiteral<"scene">;
            name: z.ZodEnum<{
                remote: "remote";
                angled: "angled";
                outdoor: "outdoor";
                service: "service";
                van: "van";
                office: "office";
            }>;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"map">;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"illustration">;
            name: z.ZodString;
            alt: z.ZodString;
        }, z.core.$strip>, z.ZodObject<{
            kind: z.ZodLiteral<"image">;
            url: z.ZodString;
            alt: z.ZodString;
            width: z.ZodOptional<z.ZodNumber>;
            height: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>], "kind">;
        reverse: z.ZodDefault<z.ZodBoolean>;
        background: z.ZodDefault<z.ZodEnum<{
            white: "white";
            ice: "ice";
            grey: "grey";
            brand: "brand";
            navy: "navy";
        }>>;
        showActions: z.ZodDefault<z.ZodBoolean>;
        showAccreditations: z.ZodDefault<z.ZodBoolean>;
        id: z.ZodString;
        hidden: z.ZodDefault<z.ZodBoolean>;
        anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"quick_quiz">;
        badges: z.ZodArray<z.ZodString>;
        title: z.ZodString;
        intro: z.ZodString;
        options: z.ZodArray<z.ZodObject<{
            size: z.ZodEnum<{
                small: "small";
                medium: "medium";
                large: "large";
            }>;
            label: z.ZodString;
            detail: z.ZodString;
            icon: z.ZodEnum<{
                phone: "phone";
                mail: "mail";
                check: "check";
                checkCircle: "checkCircle";
                arrowRight: "arrowRight";
                snowflake: "snowflake";
                wrench: "wrench";
                gauge: "gauge";
                shield: "shield";
                star: "star";
                clock: "clock";
                mapPin: "mapPin";
                home: "home";
                building: "building";
                thermometer: "thermometer";
                sun: "sun";
                users: "users";
                calendar: "calendar";
                award: "award";
                leaf: "leaf";
                wind: "wind";
                pound: "pound";
                info: "info";
                sparkles: "sparkles";
                ruler: "ruler";
                server: "server";
                quote: "quote";
                engineer: "engineer";
                trophy: "trophy";
                globe: "globe";
                card: "card";
                briefcase: "briefcase";
                chat: "chat";
            }>;
        }, z.core.$strip>>;
        id: z.ZodString;
        hidden: z.ZodDefault<z.ZodBoolean>;
        anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"features">;
        title: z.ZodString;
        items: z.ZodArray<z.ZodObject<{
            icon: z.ZodEnum<{
                phone: "phone";
                mail: "mail";
                check: "check";
                checkCircle: "checkCircle";
                arrowRight: "arrowRight";
                snowflake: "snowflake";
                wrench: "wrench";
                gauge: "gauge";
                shield: "shield";
                star: "star";
                clock: "clock";
                mapPin: "mapPin";
                home: "home";
                building: "building";
                thermometer: "thermometer";
                sun: "sun";
                users: "users";
                calendar: "calendar";
                award: "award";
                leaf: "leaf";
                wind: "wind";
                pound: "pound";
                info: "info";
                sparkles: "sparkles";
                ruler: "ruler";
                server: "server";
                quote: "quote";
                engineer: "engineer";
                trophy: "trophy";
                globe: "globe";
                card: "card";
                briefcase: "briefcase";
                chat: "chat";
            }>;
            title: z.ZodString;
            text: z.ZodString;
        }, z.core.$strip>>;
        id: z.ZodString;
        hidden: z.ZodDefault<z.ZodBoolean>;
        anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"process">;
        title: z.ZodString;
        intro: z.ZodString;
        items: z.ZodArray<z.ZodObject<{
            icon: z.ZodEnum<{
                phone: "phone";
                mail: "mail";
                check: "check";
                checkCircle: "checkCircle";
                arrowRight: "arrowRight";
                snowflake: "snowflake";
                wrench: "wrench";
                gauge: "gauge";
                shield: "shield";
                star: "star";
                clock: "clock";
                mapPin: "mapPin";
                home: "home";
                building: "building";
                thermometer: "thermometer";
                sun: "sun";
                users: "users";
                calendar: "calendar";
                award: "award";
                leaf: "leaf";
                wind: "wind";
                pound: "pound";
                info: "info";
                sparkles: "sparkles";
                ruler: "ruler";
                server: "server";
                quote: "quote";
                engineer: "engineer";
                trophy: "trophy";
                globe: "globe";
                card: "card";
                briefcase: "briefcase";
                chat: "chat";
            }>;
            title: z.ZodString;
            text: z.ZodString;
        }, z.core.$strip>>;
        id: z.ZodString;
        hidden: z.ZodDefault<z.ZodBoolean>;
        anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"stats">;
        id: z.ZodString;
        hidden: z.ZodDefault<z.ZodBoolean>;
        anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"services">;
        title: z.ZodString;
        intro: z.ZodString;
        featuredOnly: z.ZodDefault<z.ZodBoolean>;
        id: z.ZodString;
        hidden: z.ZodDefault<z.ZodBoolean>;
        anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"reviews">;
        title: z.ZodString;
        intro: z.ZodString;
        id: z.ZodString;
        hidden: z.ZodDefault<z.ZodBoolean>;
        anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"faq">;
        title: z.ZodString;
        intro: z.ZodString;
        category: z.ZodOptional<z.ZodString>;
        id: z.ZodString;
        hidden: z.ZodDefault<z.ZodBoolean>;
        anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"brands">;
        title: z.ZodString;
        items: z.ZodArray<z.ZodString>;
        id: z.ZodString;
        hidden: z.ZodDefault<z.ZodBoolean>;
        anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"team">;
        title: z.ZodString;
        members: z.ZodArray<z.ZodObject<{
            name: z.ZodString;
            role: z.ZodString;
            photo: z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
                kind: z.ZodLiteral<"scene">;
                name: z.ZodEnum<{
                    remote: "remote";
                    angled: "angled";
                    outdoor: "outdoor";
                    service: "service";
                    van: "van";
                    office: "office";
                }>;
            }, z.core.$strip>, z.ZodObject<{
                kind: z.ZodLiteral<"map">;
            }, z.core.$strip>, z.ZodObject<{
                kind: z.ZodLiteral<"illustration">;
                name: z.ZodString;
                alt: z.ZodString;
            }, z.core.$strip>, z.ZodObject<{
                kind: z.ZodLiteral<"image">;
                url: z.ZodString;
                alt: z.ZodString;
                width: z.ZodOptional<z.ZodNumber>;
                height: z.ZodOptional<z.ZodNumber>;
            }, z.core.$strip>], "kind">>;
        }, z.core.$strip>>;
        id: z.ZodString;
        hidden: z.ZodDefault<z.ZodBoolean>;
        anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"cta">;
        title: z.ZodString;
        text: z.ZodString;
        ctas: z.ZodArray<z.ZodObject<{
            label: z.ZodString;
            href: z.ZodString;
            variant: z.ZodDefault<z.ZodEnum<{
                primary: "primary";
                secondary: "secondary";
                dark: "dark";
            }>>;
        }, z.core.$strip>>;
        id: z.ZodString;
        hidden: z.ZodDefault<z.ZodBoolean>;
        anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"rich_text">;
        title: z.ZodString;
        body: z.ZodString;
        id: z.ZodString;
        hidden: z.ZodDefault<z.ZodBoolean>;
        anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"areas">;
        title: z.ZodString;
        intro: z.ZodString;
        showMap: z.ZodDefault<z.ZodBoolean>;
        id: z.ZodString;
        hidden: z.ZodDefault<z.ZodBoolean>;
        anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"contact">;
        title: z.ZodString;
        intro: z.ZodString;
        showForm: z.ZodDefault<z.ZodBoolean>;
        showHours: z.ZodDefault<z.ZodBoolean>;
        id: z.ZodString;
        hidden: z.ZodDefault<z.ZodBoolean>;
        anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"posts">;
        title: z.ZodString;
        intro: z.ZodString;
        limit: z.ZodDefault<z.ZodNumber>;
        id: z.ZodString;
        hidden: z.ZodDefault<z.ZodBoolean>;
        anchor: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    }, z.core.$strip>], "type">>;
}, z.core.$strip>;
type PageDocument = z.infer<typeof pageDocumentSchema>;
/** Parses a stored document for rendering: drops invalid blocks instead of failing the whole page. */
declare function parsePageForRender(raw: unknown): {
    doc: PageDocument | null;
    skipped: {
        index: number;
        type: unknown;
        issues: string[];
    }[];
};
/** `*word*` → highlighted. Returns segments so each renderer decides the markup (no HTML injection). */
declare function splitEmphasis(text: string): {
    text: string;
    em: boolean;
}[];
declare const stripEmphasis: (text: string) => string;

/** Site-wide settings, navigation menus and blog posts (WordPress: Settings, Menus, Posts). */

/** Turns "0115 000 0000" into "tel:+441150000000" for click-to-call links. */
declare function phoneHref(phone: string): string;
/**
 * Marketing copy that lives outside page blocks (quote page hero, header drop-downs, footer, chat).
 * Defaults are the launch copy, so settings saved before this group existed stay valid.
 */
declare const DEFAULT_SITE_CONTENT: {
    readonly quotePage: {
        readonly title: "Your Instant *Air Con* Quote";
        readonly intro: "Answer a few quick questions and watch your price update live. It takes about two minutes and there’s no obligation.";
        readonly highlights: readonly [{
            readonly icon: "shield";
            readonly text: "F-Gas certified engineers";
        }];
        readonly ticker: readonly ["Fast And Easy", "Fixed Price Guarantee", "Professional Installations", "No Obligation Survey"];
    };
    readonly servicesMenu: {
        readonly promos: readonly [{
            readonly title: "Need a new air con system?";
            readonly cta: "Get an instant quote";
            readonly href: "/get-a-quote";
        }, {
            readonly title: "Annual service due?";
            readonly cta: "Book a service";
            readonly href: "/contact";
        }, {
            readonly title: "System not cooling?";
            readonly cta: "Book a repair";
            readonly href: "/contact";
        }];
    };
    readonly areasMenu: {
        readonly facts: readonly [{
            readonly icon: "mapPin";
            readonly big: "25";
            readonly small: "mile radius";
            readonly text: "Covering Nottingham & Nottinghamshire";
        }, {
            readonly icon: "clock";
            readonly big: "48";
            readonly small: "hour surveys";
            readonly text: "Fast surveys across our service area";
        }, {
            readonly icon: "shield";
            readonly big: "£0";
            readonly small: "call-out fees";
            readonly text: "Same fixed prices wherever you are";
        }];
    };
    readonly footer: {
        readonly callTitle: "Schedule a call";
        readonly payments: readonly ["visa", "mastercard", "paypal", "finance"];
        readonly paymentLink: {
            readonly enabled: true;
            readonly label: "Make a payment";
            readonly href: "/contact";
        };
        readonly legalNote: "{legalName} is fully insured and F-Gas certified. Finance options, where offered, are subject to status and credit checks.";
    };
    readonly chat: {
        readonly enabled: true;
        readonly teamName: "NXTGEN team";
        readonly replyTime: "Typically replies in minutes";
        readonly greeting: "Hi there 👋 How can we help you stay comfortable today?";
        readonly quickLinks: readonly [{
            readonly label: "Get an instant quote";
            readonly href: "/get-a-quote";
        }];
        readonly showCall: true;
        readonly showWhatsApp: false;
        readonly showCallback: true;
        readonly callbackTitle: "Or request a callback";
        readonly thanksMessage: "We’ll call you back shortly.";
    };
    readonly serviceCta: {
        readonly text: "Get an instant price online, then book your free, no-obligation survey.";
    };
};
declare const siteContentSchema: z.ZodObject<{
    quotePage: z.ZodObject<{
        title: z.ZodString;
        intro: z.ZodString;
        highlights: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
            icon: z.ZodEnum<{
                phone: "phone";
                mail: "mail";
                check: "check";
                checkCircle: "checkCircle";
                arrowRight: "arrowRight";
                snowflake: "snowflake";
                wrench: "wrench";
                gauge: "gauge";
                shield: "shield";
                star: "star";
                clock: "clock";
                mapPin: "mapPin";
                home: "home";
                building: "building";
                thermometer: "thermometer";
                sun: "sun";
                users: "users";
                calendar: "calendar";
                award: "award";
                leaf: "leaf";
                wind: "wind";
                pound: "pound";
                info: "info";
                sparkles: "sparkles";
                ruler: "ruler";
                server: "server";
                quote: "quote";
                engineer: "engineer";
                trophy: "trophy";
                globe: "globe";
                card: "card";
                briefcase: "briefcase";
                chat: "chat";
            }>;
            text: z.ZodString;
        }, z.core.$strip>, z.ZodPipe<z.ZodString, z.ZodTransform<{
            icon: "shield";
            text: string;
        }, string>>]>>;
        ticker: z.ZodArray<z.ZodString>;
    }, z.core.$strip>;
    servicesMenu: z.ZodObject<{
        promos: z.ZodArray<z.ZodObject<{
            title: z.ZodString;
            cta: z.ZodString;
            href: z.ZodString;
        }, z.core.$strip>>;
    }, z.core.$strip>;
    areasMenu: z.ZodObject<{
        facts: z.ZodArray<z.ZodObject<{
            icon: z.ZodEnum<{
                phone: "phone";
                mail: "mail";
                check: "check";
                checkCircle: "checkCircle";
                arrowRight: "arrowRight";
                snowflake: "snowflake";
                wrench: "wrench";
                gauge: "gauge";
                shield: "shield";
                star: "star";
                clock: "clock";
                mapPin: "mapPin";
                home: "home";
                building: "building";
                thermometer: "thermometer";
                sun: "sun";
                users: "users";
                calendar: "calendar";
                award: "award";
                leaf: "leaf";
                wind: "wind";
                pound: "pound";
                info: "info";
                sparkles: "sparkles";
                ruler: "ruler";
                server: "server";
                quote: "quote";
                engineer: "engineer";
                trophy: "trophy";
                globe: "globe";
                card: "card";
                briefcase: "briefcase";
                chat: "chat";
            }>;
            big: z.ZodString;
            small: z.ZodString;
            text: z.ZodString;
        }, z.core.$strip>>;
    }, z.core.$strip>;
    footer: z.ZodObject<{
        callTitle: z.ZodString;
        payments: z.ZodArray<z.ZodEnum<{
            visa: "visa";
            mastercard: "mastercard";
            paypal: "paypal";
            finance: "finance";
            amex: "amex";
            applepay: "applepay";
            googlepay: "googlepay";
            banktransfer: "banktransfer";
        }>>;
        paymentLink: z.ZodObject<{
            enabled: z.ZodDefault<z.ZodBoolean>;
            label: z.ZodString;
            href: z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>;
        }, z.core.$strip>;
        legalNote: z.ZodString;
    }, z.core.$strip>;
    chat: z.ZodObject<{
        enabled: z.ZodDefault<z.ZodBoolean>;
        teamName: z.ZodDefault<z.ZodString>;
        replyTime: z.ZodString;
        greeting: z.ZodDefault<z.ZodString>;
        quickLinks: z.ZodDefault<z.ZodArray<z.ZodObject<{
            label: z.ZodString;
            href: z.ZodString;
        }, z.core.$strip>>>;
        showCall: z.ZodDefault<z.ZodBoolean>;
        showWhatsApp: z.ZodDefault<z.ZodBoolean>;
        showCallback: z.ZodDefault<z.ZodBoolean>;
        callbackTitle: z.ZodDefault<z.ZodString>;
        thanksMessage: z.ZodDefault<z.ZodString>;
    }, z.core.$strip>;
    serviceCta: z.ZodObject<{
        text: z.ZodString;
    }, z.core.$strip>;
}, z.core.$strip>;
type SiteContent = z.infer<typeof siteContentSchema>;
/** Stored content (possibly missing or partial) → complete content. Never throws. */
declare function withContentDefaults(raw: unknown): SiteContent;
declare const siteSettingsSchema: z.ZodObject<{
    identity: z.ZodObject<{
        name: z.ZodString;
        shortName: z.ZodString;
        legalName: z.ZodString;
        tagline: z.ZodString;
        logoUrl: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    }, z.core.$strip>;
    contact: z.ZodObject<{
        phone: z.ZodString;
        email: z.ZodString;
        whatsapp: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
        address: z.ZodObject<{
            street: z.ZodString;
            locality: z.ZodString;
            region: z.ZodString;
            postcode: z.ZodString;
            country: z.ZodDefault<z.ZodString>;
        }, z.core.$strip>;
        hideStreet: z.ZodDefault<z.ZodBoolean>;
        geo: z.ZodOptional<z.ZodObject<{
            latitude: z.ZodNumber;
            longitude: z.ZodNumber;
        }, z.core.$strip>>;
    }, z.core.$strip>;
    hours: z.ZodArray<z.ZodObject<{
        days: z.ZodArray<z.ZodEnum<{
            Monday: "Monday";
            Tuesday: "Tuesday";
            Wednesday: "Wednesday";
            Thursday: "Thursday";
            Friday: "Friday";
            Saturday: "Saturday";
            Sunday: "Sunday";
        }>>;
        label: z.ZodString;
        opens: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
        closes: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
        note: z.ZodString;
    }, z.core.$strip>>;
    trust: z.ZodObject<{
        foundedYear: z.ZodOptional<z.ZodNumber>;
        showRating: z.ZodDefault<z.ZodBoolean>;
        ratingValue: z.ZodOptional<z.ZodNumber>;
        ratingCount: z.ZodOptional<z.ZodNumber>;
        ratingSource: z.ZodString;
        accreditations: z.ZodArray<z.ZodString>;
    }, z.core.$strip>;
    social: z.ZodObject<{
        facebook: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
        instagram: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
        google: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
        linkedin: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
        tiktok: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
        youtube: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    }, z.core.$strip>;
    seo: z.ZodObject<{
        titleTemplate: z.ZodString;
        defaultDescription: z.ZodString;
        defaultOgImage: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
        googleSiteVerification: z.ZodString;
        ga4MeasurementId: z.ZodDefault<z.ZodString>;
    }, z.core.$strip>;
    announcement: z.ZodObject<{
        enabled: z.ZodDefault<z.ZodBoolean>;
        text: z.ZodString;
        href: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodPipe<z.ZodLiteral<"">, z.ZodTransform<undefined, "">>]>;
    }, z.core.$strip>;
    content: z.ZodDefault<z.ZodObject<{
        quotePage: z.ZodObject<{
            title: z.ZodString;
            intro: z.ZodString;
            highlights: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
                icon: z.ZodEnum<{
                    phone: "phone";
                    mail: "mail";
                    check: "check";
                    checkCircle: "checkCircle";
                    arrowRight: "arrowRight";
                    snowflake: "snowflake";
                    wrench: "wrench";
                    gauge: "gauge";
                    shield: "shield";
                    star: "star";
                    clock: "clock";
                    mapPin: "mapPin";
                    home: "home";
                    building: "building";
                    thermometer: "thermometer";
                    sun: "sun";
                    users: "users";
                    calendar: "calendar";
                    award: "award";
                    leaf: "leaf";
                    wind: "wind";
                    pound: "pound";
                    info: "info";
                    sparkles: "sparkles";
                    ruler: "ruler";
                    server: "server";
                    quote: "quote";
                    engineer: "engineer";
                    trophy: "trophy";
                    globe: "globe";
                    card: "card";
                    briefcase: "briefcase";
                    chat: "chat";
                }>;
                text: z.ZodString;
            }, z.core.$strip>, z.ZodPipe<z.ZodString, z.ZodTransform<{
                icon: "shield";
                text: string;
            }, string>>]>>;
            ticker: z.ZodArray<z.ZodString>;
        }, z.core.$strip>;
        servicesMenu: z.ZodObject<{
            promos: z.ZodArray<z.ZodObject<{
                title: z.ZodString;
                cta: z.ZodString;
                href: z.ZodString;
            }, z.core.$strip>>;
        }, z.core.$strip>;
        areasMenu: z.ZodObject<{
            facts: z.ZodArray<z.ZodObject<{
                icon: z.ZodEnum<{
                    phone: "phone";
                    mail: "mail";
                    check: "check";
                    checkCircle: "checkCircle";
                    arrowRight: "arrowRight";
                    snowflake: "snowflake";
                    wrench: "wrench";
                    gauge: "gauge";
                    shield: "shield";
                    star: "star";
                    clock: "clock";
                    mapPin: "mapPin";
                    home: "home";
                    building: "building";
                    thermometer: "thermometer";
                    sun: "sun";
                    users: "users";
                    calendar: "calendar";
                    award: "award";
                    leaf: "leaf";
                    wind: "wind";
                    pound: "pound";
                    info: "info";
                    sparkles: "sparkles";
                    ruler: "ruler";
                    server: "server";
                    quote: "quote";
                    engineer: "engineer";
                    trophy: "trophy";
                    globe: "globe";
                    card: "card";
                    briefcase: "briefcase";
                    chat: "chat";
                }>;
                big: z.ZodString;
                small: z.ZodString;
                text: z.ZodString;
            }, z.core.$strip>>;
        }, z.core.$strip>;
        footer: z.ZodObject<{
            callTitle: z.ZodString;
            payments: z.ZodArray<z.ZodEnum<{
                visa: "visa";
                mastercard: "mastercard";
                paypal: "paypal";
                finance: "finance";
                amex: "amex";
                applepay: "applepay";
                googlepay: "googlepay";
                banktransfer: "banktransfer";
            }>>;
            paymentLink: z.ZodObject<{
                enabled: z.ZodDefault<z.ZodBoolean>;
                label: z.ZodString;
                href: z.ZodUnion<[z.ZodString, z.ZodLiteral<"">]>;
            }, z.core.$strip>;
            legalNote: z.ZodString;
        }, z.core.$strip>;
        chat: z.ZodObject<{
            enabled: z.ZodDefault<z.ZodBoolean>;
            teamName: z.ZodDefault<z.ZodString>;
            replyTime: z.ZodString;
            greeting: z.ZodDefault<z.ZodString>;
            quickLinks: z.ZodDefault<z.ZodArray<z.ZodObject<{
                label: z.ZodString;
                href: z.ZodString;
            }, z.core.$strip>>>;
            showCall: z.ZodDefault<z.ZodBoolean>;
            showWhatsApp: z.ZodDefault<z.ZodBoolean>;
            showCallback: z.ZodDefault<z.ZodBoolean>;
            callbackTitle: z.ZodDefault<z.ZodString>;
            thanksMessage: z.ZodDefault<z.ZodString>;
        }, z.core.$strip>;
        serviceCta: z.ZodObject<{
            text: z.ZodString;
        }, z.core.$strip>;
    }, z.core.$strip>>;
}, z.core.$strip>;
type SiteSettings = z.infer<typeof siteSettingsSchema>;
interface MenuItem {
    label: string;
    href: string;
    auto?: 'services' | 'areas';
    hideOnNarrow?: boolean;
    icon?: (typeof ICON_NAMES)[number];
    children?: MenuItem[];
}
/** Estimated reading time in minutes (≈200 wpm). */
declare const readingMinutes: (html: string) => number;

/**
 * Online quote estimator (the website's "Get a quote" wizard).
 *
 * Option keys (wallSplit, upTo5, wifi …) are fixed: the website's calculation and stored
 * submissions refer to them. Everything a person reads or pays is editable: labels, hints,
 * prices, multipliers and the cooling-load rules.
 *
 * Prices are whole pounds as [min, max] ranges (the estimator shows a range, not a single figure).
 */

declare const priceRangeSchema: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
type PriceRange = z.infer<typeof priceRangeSchema>;
declare const ADD_ON_UNITS: readonly ["perIndoorUnit", "perSystem", "perJob", "annual"];
declare const FIELD_MODES: readonly ["required", "optional", "hidden"];
type FieldMode = (typeof FIELD_MODES)[number];
/**
 * Email and phone both set to "optional" means the visitor can give either one, but must give
 * at least one (so the team can always reply). The website and the API both apply this rule.
 */
declare const contactNeedsEither: (c: {
    email: FieldMode;
    phone: FieldMode;
}) => boolean;
declare const quoteFormSchema: z.ZodObject<{
    steps: z.ZodObject<{
        property: z.ZodObject<{
            title: z.ZodString;
            heading: z.ZodString;
            intro: z.ZodString;
        }, z.core.$strip>;
        rooms: z.ZodObject<{
            title: z.ZodString;
            heading: z.ZodString;
            intro: z.ZodString;
        }, z.core.$strip>;
        options: z.ZodObject<{
            title: z.ZodString;
            heading: z.ZodString;
            intro: z.ZodString;
        }, z.core.$strip>;
        details: z.ZodObject<{
            title: z.ZodString;
            heading: z.ZodString;
            intro: z.ZodString;
        }, z.core.$strip>;
    }, z.core.$strip>;
    buildingTypes: z.ZodObject<{
        domestic: z.ZodArray<z.ZodObject<{
            value: z.ZodString;
            label: z.ZodString;
            icon: z.ZodDefault<z.ZodEnum<{
                phone: "phone";
                mail: "mail";
                check: "check";
                checkCircle: "checkCircle";
                arrowRight: "arrowRight";
                snowflake: "snowflake";
                wrench: "wrench";
                gauge: "gauge";
                shield: "shield";
                star: "star";
                clock: "clock";
                mapPin: "mapPin";
                home: "home";
                building: "building";
                thermometer: "thermometer";
                sun: "sun";
                users: "users";
                calendar: "calendar";
                award: "award";
                leaf: "leaf";
                wind: "wind";
                pound: "pound";
                info: "info";
                sparkles: "sparkles";
                ruler: "ruler";
                server: "server";
                quote: "quote";
                engineer: "engineer";
                trophy: "trophy";
                globe: "globe";
                card: "card";
                briefcase: "briefcase";
                chat: "chat";
            }>>;
        }, z.core.$strip>>;
        commercial: z.ZodArray<z.ZodObject<{
            value: z.ZodString;
            label: z.ZodString;
            icon: z.ZodDefault<z.ZodEnum<{
                phone: "phone";
                mail: "mail";
                check: "check";
                checkCircle: "checkCircle";
                arrowRight: "arrowRight";
                snowflake: "snowflake";
                wrench: "wrench";
                gauge: "gauge";
                shield: "shield";
                star: "star";
                clock: "clock";
                mapPin: "mapPin";
                home: "home";
                building: "building";
                thermometer: "thermometer";
                sun: "sun";
                users: "users";
                calendar: "calendar";
                award: "award";
                leaf: "leaf";
                wind: "wind";
                pound: "pound";
                info: "info";
                sparkles: "sparkles";
                ruler: "ruler";
                server: "server";
                quote: "quote";
                engineer: "engineer";
                trophy: "trophy";
                globe: "globe";
                card: "card";
                briefcase: "briefcase";
                chat: "chat";
            }>>;
        }, z.core.$strip>>;
    }, z.core.$strip>;
    propertySizes: z.ZodObject<{
        domestic: z.ZodArray<z.ZodObject<{
            value: z.ZodString;
            label: z.ZodString;
        }, z.core.$strip>>;
        commercial: z.ZodArray<z.ZodObject<{
            value: z.ZodString;
            label: z.ZodString;
        }, z.core.$strip>>;
    }, z.core.$strip>;
    maxRooms: z.ZodNumber;
    maxRoomLengthM: z.ZodNumber;
    contact: z.ZodObject<{
        lastName: z.ZodEnum<{
            optional: "optional";
            hidden: "hidden";
            required: "required";
        }>;
        email: z.ZodEnum<{
            optional: "optional";
            hidden: "hidden";
            required: "required";
        }>;
        phone: z.ZodEnum<{
            optional: "optional";
            hidden: "hidden";
            required: "required";
        }>;
        postcode: z.ZodEnum<{
            optional: "optional";
            hidden: "hidden";
            required: "required";
        }>;
        callbackTime: z.ZodEnum<{
            optional: "optional";
            hidden: "hidden";
            required: "required";
        }>;
        notes: z.ZodEnum<{
            optional: "optional";
            hidden: "hidden";
        }>;
    }, z.core.$strip>;
    callbackTimes: z.ZodArray<z.ZodObject<{
        value: z.ZodString;
        label: z.ZodString;
        hint: z.ZodString;
    }, z.core.$strip>>;
    promises: z.ZodDefault<z.ZodArray<z.ZodString>>;
    consentText: z.ZodString;
    successTitle: z.ZodString;
    successMessage: z.ZodString;
}, z.core.$strip>;
type QuoteForm = z.infer<typeof quoteFormSchema>;
declare const quoteEstimatorSchema: z.ZodObject<{
    currency: z.ZodLiteral<"GBP">;
    pricesIncludeVat: z.ZodBoolean;
    roundTo: z.ZodNumber;
    minimumInstallPrice: z.ZodNumber;
    cooling: z.ZodObject<{
        wattsPerCubicMetre: z.ZodNumber;
        wattsPerPerson: z.ZodNumber;
        occupantsIncluded: z.ZodNumber;
        safetyMargin: z.ZodNumber;
        insulation: z.ZodObject<{
            good: z.ZodObject<{
                multiplier: z.ZodNumber;
                hint: z.ZodString;
                label: z.ZodString;
            }, z.core.$strip>;
            average: z.ZodObject<{
                multiplier: z.ZodNumber;
                hint: z.ZodString;
                label: z.ZodString;
            }, z.core.$strip>;
            poor: z.ZodObject<{
                multiplier: z.ZodNumber;
                hint: z.ZodString;
                label: z.ZodString;
            }, z.core.$strip>;
        }, z.core.$strip>;
        sunExposure: z.ZodObject<{
            low: z.ZodObject<{
                multiplier: z.ZodNumber;
                hint: z.ZodString;
                label: z.ZodString;
            }, z.core.$strip>;
            medium: z.ZodObject<{
                multiplier: z.ZodNumber;
                hint: z.ZodString;
                label: z.ZodString;
            }, z.core.$strip>;
            high: z.ZodObject<{
                multiplier: z.ZodNumber;
                hint: z.ZodString;
                label: z.ZodString;
            }, z.core.$strip>;
        }, z.core.$strip>;
    }, z.core.$strip>;
    roomTypes: z.ZodObject<{
        office: z.ZodObject<{
            label: z.ZodString;
            loadMultiplier: z.ZodNumber;
        }, z.core.$strip>;
        commercial: z.ZodObject<{
            label: z.ZodString;
            loadMultiplier: z.ZodNumber;
        }, z.core.$strip>;
        bedroom: z.ZodObject<{
            label: z.ZodString;
            loadMultiplier: z.ZodNumber;
        }, z.core.$strip>;
        living: z.ZodObject<{
            label: z.ZodString;
            loadMultiplier: z.ZodNumber;
        }, z.core.$strip>;
        kitchen: z.ZodObject<{
            label: z.ZodString;
            loadMultiplier: z.ZodNumber;
        }, z.core.$strip>;
        loft: z.ZodObject<{
            label: z.ZodString;
            loadMultiplier: z.ZodNumber;
        }, z.core.$strip>;
        conservatory: z.ZodObject<{
            label: z.ZodString;
            loadMultiplier: z.ZodNumber;
        }, z.core.$strip>;
        gardenRoom: z.ZodObject<{
            label: z.ZodString;
            loadMultiplier: z.ZodNumber;
        }, z.core.$strip>;
        openPlan: z.ZodObject<{
            label: z.ZodString;
            loadMultiplier: z.ZodNumber;
        }, z.core.$strip>;
        serverRoom: z.ZodObject<{
            label: z.ZodString;
            loadMultiplier: z.ZodNumber;
        }, z.core.$strip>;
    }, z.core.$strip>;
    unitTypes: z.ZodObject<{
        wallSplit: z.ZodObject<{
            description: z.ZodString;
            maxIndoorUnitsPerSystem: z.ZodNumber;
            systemBase: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            perIndoorUnit: z.ZodRecord<z.ZodEnum<{
                2: "2";
                5: "5";
                2.5: "2.5";
                3.5: "3.5";
                7.1: "7.1";
                10: "10";
            }> & z.core.$partial, z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>;
            label: z.ZodString;
        }, z.core.$strip>;
        multiSplit: z.ZodObject<{
            description: z.ZodString;
            maxIndoorUnitsPerSystem: z.ZodNumber;
            systemBase: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            perIndoorUnit: z.ZodRecord<z.ZodEnum<{
                2: "2";
                5: "5";
                2.5: "2.5";
                3.5: "3.5";
                7.1: "7.1";
                10: "10";
            }> & z.core.$partial, z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>;
            label: z.ZodString;
        }, z.core.$strip>;
        ducted: z.ZodObject<{
            description: z.ZodString;
            maxIndoorUnitsPerSystem: z.ZodNumber;
            systemBase: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            perIndoorUnit: z.ZodRecord<z.ZodEnum<{
                2: "2";
                5: "5";
                2.5: "2.5";
                3.5: "3.5";
                7.1: "7.1";
                10: "10";
            }> & z.core.$partial, z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>;
            label: z.ZodString;
        }, z.core.$strip>;
        cassette: z.ZodObject<{
            description: z.ZodString;
            maxIndoorUnitsPerSystem: z.ZodNumber;
            systemBase: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            perIndoorUnit: z.ZodRecord<z.ZodEnum<{
                2: "2";
                5: "5";
                2.5: "2.5";
                3.5: "3.5";
                7.1: "7.1";
                10: "10";
            }> & z.core.$partial, z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>>;
            label: z.ZodString;
        }, z.core.$strip>;
    }, z.core.$strip>;
    installType: z.ZodObject<{
        new: z.ZodObject<{
            perSystem: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            multiplier: z.ZodNumber;
            hint: z.ZodString;
            label: z.ZodString;
        }, z.core.$strip>;
        replacement: z.ZodObject<{
            perSystem: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            multiplier: z.ZodNumber;
            hint: z.ZodString;
            label: z.ZodString;
        }, z.core.$strip>;
    }, z.core.$strip>;
    pipework: z.ZodObject<{
        upTo5: z.ZodObject<{
            perSystem: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            label: z.ZodString;
        }, z.core.$strip>;
        '6to15': z.ZodObject<{
            perSystem: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            label: z.ZodString;
        }, z.core.$strip>;
        '16to25': z.ZodObject<{
            perSystem: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            label: z.ZodString;
        }, z.core.$strip>;
        over25: z.ZodObject<{
            perSystem: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            label: z.ZodString;
        }, z.core.$strip>;
        unsure: z.ZodObject<{
            perSystem: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            label: z.ZodString;
        }, z.core.$strip>;
    }, z.core.$strip>;
    outdoorMounting: z.ZodObject<{
        wallLow: z.ZodObject<{
            perSystem: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            label: z.ZodString;
        }, z.core.$strip>;
        wallHigh: z.ZodObject<{
            perSystem: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            label: z.ZodString;
        }, z.core.$strip>;
        ground: z.ZodObject<{
            perSystem: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            label: z.ZodString;
        }, z.core.$strip>;
        roof: z.ZodObject<{
            perSystem: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            label: z.ZodString;
        }, z.core.$strip>;
    }, z.core.$strip>;
    floorLevel: z.ZodObject<{
        ground: z.ZodObject<{
            perJob: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            label: z.ZodString;
        }, z.core.$strip>;
        first: z.ZodObject<{
            perJob: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            label: z.ZodString;
        }, z.core.$strip>;
        second: z.ZodObject<{
            perJob: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            label: z.ZodString;
        }, z.core.$strip>;
        fourth: z.ZodObject<{
            perJob: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            label: z.ZodString;
        }, z.core.$strip>;
    }, z.core.$strip>;
    electrics: z.ZodObject<{
        existing: z.ZodObject<{
            perSystem: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            label: z.ZodString;
        }, z.core.$strip>;
        newCircuit: z.ZodObject<{
            perSystem: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            label: z.ZodString;
        }, z.core.$strip>;
        unsure: z.ZodObject<{
            perSystem: z.ZodTuple<[z.ZodNumber, z.ZodNumber], null>;
            label: z.ZodString;
        }, z.core.$strip>;
    }, z.core.$strip>;
    propertyMultiplier: z.ZodObject<{
        domestic: z.ZodNumber;
        commercial: z.ZodNumber;
    }, z.core.$strip>;
    addOns: z.ZodObject<{
        wifi: z.ZodObject<{
            label: z.ZodString;
            hint: z.ZodString;
            unit: z.ZodEnum<{ [K in (typeof ADD_ON_UNITS)[number]]: K; }>;
            price: typeof priceRangeSchema;
        }, z.core.$strip>;
        condensatePump: z.ZodObject<{
            label: z.ZodString;
            hint: z.ZodString;
            unit: z.ZodEnum<{ [K in (typeof ADD_ON_UNITS)[number]]: K; }>;
            price: typeof priceRangeSchema;
        }, z.core.$strip>;
        extendedWarranty: z.ZodObject<{
            label: z.ZodString;
            hint: z.ZodString;
            unit: z.ZodEnum<{ [K in (typeof ADD_ON_UNITS)[number]]: K; }>;
            price: typeof priceRangeSchema;
        }, z.core.$strip>;
        maintenancePlan: z.ZodObject<{
            label: z.ZodString;
            hint: z.ZodString;
            unit: z.ZodEnum<{ [K in (typeof ADD_ON_UNITS)[number]]: K; }>;
            price: typeof priceRangeSchema;
        }, z.core.$strip>;
    }, z.core.$strip>;
    form: z.ZodDefault<z.ZodObject<{
        steps: z.ZodObject<{
            property: z.ZodObject<{
                title: z.ZodString;
                heading: z.ZodString;
                intro: z.ZodString;
            }, z.core.$strip>;
            rooms: z.ZodObject<{
                title: z.ZodString;
                heading: z.ZodString;
                intro: z.ZodString;
            }, z.core.$strip>;
            options: z.ZodObject<{
                title: z.ZodString;
                heading: z.ZodString;
                intro: z.ZodString;
            }, z.core.$strip>;
            details: z.ZodObject<{
                title: z.ZodString;
                heading: z.ZodString;
                intro: z.ZodString;
            }, z.core.$strip>;
        }, z.core.$strip>;
        buildingTypes: z.ZodObject<{
            domestic: z.ZodArray<z.ZodObject<{
                value: z.ZodString;
                label: z.ZodString;
                icon: z.ZodDefault<z.ZodEnum<{
                    phone: "phone";
                    mail: "mail";
                    check: "check";
                    checkCircle: "checkCircle";
                    arrowRight: "arrowRight";
                    snowflake: "snowflake";
                    wrench: "wrench";
                    gauge: "gauge";
                    shield: "shield";
                    star: "star";
                    clock: "clock";
                    mapPin: "mapPin";
                    home: "home";
                    building: "building";
                    thermometer: "thermometer";
                    sun: "sun";
                    users: "users";
                    calendar: "calendar";
                    award: "award";
                    leaf: "leaf";
                    wind: "wind";
                    pound: "pound";
                    info: "info";
                    sparkles: "sparkles";
                    ruler: "ruler";
                    server: "server";
                    quote: "quote";
                    engineer: "engineer";
                    trophy: "trophy";
                    globe: "globe";
                    card: "card";
                    briefcase: "briefcase";
                    chat: "chat";
                }>>;
            }, z.core.$strip>>;
            commercial: z.ZodArray<z.ZodObject<{
                value: z.ZodString;
                label: z.ZodString;
                icon: z.ZodDefault<z.ZodEnum<{
                    phone: "phone";
                    mail: "mail";
                    check: "check";
                    checkCircle: "checkCircle";
                    arrowRight: "arrowRight";
                    snowflake: "snowflake";
                    wrench: "wrench";
                    gauge: "gauge";
                    shield: "shield";
                    star: "star";
                    clock: "clock";
                    mapPin: "mapPin";
                    home: "home";
                    building: "building";
                    thermometer: "thermometer";
                    sun: "sun";
                    users: "users";
                    calendar: "calendar";
                    award: "award";
                    leaf: "leaf";
                    wind: "wind";
                    pound: "pound";
                    info: "info";
                    sparkles: "sparkles";
                    ruler: "ruler";
                    server: "server";
                    quote: "quote";
                    engineer: "engineer";
                    trophy: "trophy";
                    globe: "globe";
                    card: "card";
                    briefcase: "briefcase";
                    chat: "chat";
                }>>;
            }, z.core.$strip>>;
        }, z.core.$strip>;
        propertySizes: z.ZodObject<{
            domestic: z.ZodArray<z.ZodObject<{
                value: z.ZodString;
                label: z.ZodString;
            }, z.core.$strip>>;
            commercial: z.ZodArray<z.ZodObject<{
                value: z.ZodString;
                label: z.ZodString;
            }, z.core.$strip>>;
        }, z.core.$strip>;
        maxRooms: z.ZodNumber;
        maxRoomLengthM: z.ZodNumber;
        contact: z.ZodObject<{
            lastName: z.ZodEnum<{
                optional: "optional";
                hidden: "hidden";
                required: "required";
            }>;
            email: z.ZodEnum<{
                optional: "optional";
                hidden: "hidden";
                required: "required";
            }>;
            phone: z.ZodEnum<{
                optional: "optional";
                hidden: "hidden";
                required: "required";
            }>;
            postcode: z.ZodEnum<{
                optional: "optional";
                hidden: "hidden";
                required: "required";
            }>;
            callbackTime: z.ZodEnum<{
                optional: "optional";
                hidden: "hidden";
                required: "required";
            }>;
            notes: z.ZodEnum<{
                optional: "optional";
                hidden: "hidden";
            }>;
        }, z.core.$strip>;
        callbackTimes: z.ZodArray<z.ZodObject<{
            value: z.ZodString;
            label: z.ZodString;
            hint: z.ZodString;
        }, z.core.$strip>>;
        promises: z.ZodDefault<z.ZodArray<z.ZodString>>;
        consentText: z.ZodString;
        successTitle: z.ZodString;
        successMessage: z.ZodString;
    }, z.core.$strip>>;
    routing: z.ZodDefault<z.ZodObject<{
        mode: z.ZodEnum<{
            unassigned: "unassigned";
            person: "person";
            round_robin: "round_robin";
        }>;
        personId: z.ZodDefault<z.ZodNullable<z.ZodString>>;
    }, z.core.$strip>>;
}, z.core.$strip>;
type QuoteEstimator = z.infer<typeof quoteEstimatorSchema>;

/**
 * Instant quote maths, shared by the website (live price as you type) and the API (the price that
 * is stored on the quotation). The API always recomputes from the submitted inputs with the current
 * estimator settings, so a price changed in the browser has no effect.
 * All rates come from QuoteEstimator (admin portal → Quote estimator); there are no numbers here.
 */

type LengthUnit = 'm' | 'ft';
type Range = readonly [min: number, max: number];
declare const UNIT_SIZES_KW: readonly [2, 2.5, 3.5, 5, 7.1, 10];
type UnitSizeKw = (typeof UNIT_SIZES_KW)[number];
type C = QuoteEstimator;
type PropertyType = keyof C['propertyMultiplier'];
type RoomType = keyof C['roomTypes'];
type InsulationLevel = keyof C['cooling']['insulation'];
type SunExposure = keyof C['cooling']['sunExposure'];
type UnitType = keyof C['unitTypes'];
type InstallType = keyof C['installType'];
type PipeworkBand = keyof C['pipework'];
type OutdoorMounting = keyof C['outdoorMounting'];
type FloorLevel = keyof C['floorLevel'];
type Electrics = keyof C['electrics'];
type AddOn = keyof C['addOns'];
declare const toMetres: (v: number, unit: LengthUnit) => number;
declare const fromMetres: (v: number, unit: LengthUnit) => number;
/** Loose input: the live panel calls this with half-filled form values. */
type EstimateInput = {
    propertyType?: PropertyType;
    unit?: LengthUnit;
    rooms?: Array<{
        id?: string;
        name?: string;
        type?: RoomType;
        length?: number;
        width?: number;
        ceilingHeight?: number;
        insulation?: InsulationLevel;
        sun?: SunExposure;
        occupants?: number;
    }>;
    unitType?: UnitType;
    installType?: InstallType;
    pipework?: PipeworkBand;
    outdoorMounting?: OutdoorMounting;
    floorLevel?: FloorLevel;
    electrics?: Electrics;
    addOns?: AddOn[];
};
type RoomResult = {
    id: string;
    label: string;
    areaM2: number;
    loadKw: number;
    loadBtu: number;
    /** Indoor units fitted to this room (large rooms may need more than one). */
    indoorUnits: UnitSizeKw[];
};
type LineItem = {
    label: string;
    range: Range;
};
type Estimate = {
    rooms: RoomResult[];
    indoorUnitCount: number;
    systemCount: number;
    totalKw: number;
    totalBtu: number;
    lines: LineItem[];
    /** One-off installation price range, rounded. `null` until at least one room is complete. */
    installRange: Range | null;
    /** Recurring yearly cost (maintenance plan), or null if not selected. */
    annualRange: Range | null;
    notes: string[];
};
declare const formatGBP: (n: number) => string;
declare const formatRange: ([min, max]: Range) => string;
/** Cooling load for one room in watts. */
declare function roomLoadWatts(P: C, room: NonNullable<EstimateInput['rooms']>[number], unit: LengthUnit): {
    areaM2: number;
    watts: number;
} | null;
/** Smallest offered size that covers the load; very large loads are split across several units. */
declare function sizeUnits(P: C, loadKw: number, unitType: UnitType): UnitSizeKw[];
declare function calculateEstimate(P: C, input: EstimateInput): Estimate;

/**
 * A quote request from the website's instant quote wizard. The schema is BUILT FROM the current
 * estimator settings, so the options offered, which contact fields are required, room limits and
 * the error messages all follow the admin portal. The website and the API use the same builder.
 */

declare function buildQuoteRequestSchema(cfg: QuoteEstimator): z.ZodObject<{
    contact: z.ZodObject<{
        firstName: z.ZodString;
        lastName: z.ZodString | z.ZodDefault<z.ZodOptional<z.ZodString>>;
        email: z.ZodString | z.ZodDefault<z.ZodOptional<z.ZodString>>;
        phone: z.ZodString | z.ZodDefault<z.ZodOptional<z.ZodString>>;
        postcode: z.ZodString | z.ZodDefault<z.ZodOptional<z.ZodString>>;
        callbackTime: z.ZodString | z.ZodDefault<z.ZodOptional<z.ZodString>>;
        notes: z.ZodDefault<z.ZodOptional<z.ZodString>>;
        consent: z.ZodLiteral<true>;
    }, z.core.$strip>;
    propertyType: z.ZodEnum<{
        domestic: "domestic";
        commercial: "commercial";
    }>;
    building: z.ZodString;
    size: z.ZodString;
    unit: z.ZodDefault<z.ZodEnum<{
        m: "m";
        ft: "ft";
    }>>;
    rooms: z.ZodArray<z.ZodObject<{
        name: z.ZodDefault<z.ZodOptional<z.ZodString>>;
        type: z.ZodEnum<{
            office: "office";
            commercial: "commercial";
            bedroom: "bedroom";
            living: "living";
            kitchen: "kitchen";
            loft: "loft";
            conservatory: "conservatory";
            gardenRoom: "gardenRoom";
            openPlan: "openPlan";
            serverRoom: "serverRoom";
        }>;
        length: z.ZodNumber;
        width: z.ZodNumber;
        ceilingHeight: z.ZodOptional<z.ZodNumber>;
        insulation: z.ZodEnum<{
            good: "good";
            average: "average";
            poor: "poor";
        }>;
        sun: z.ZodEnum<{
            medium: "medium";
            low: "low";
            high: "high";
        }>;
        occupants: z.ZodNumber;
    }, z.core.$strip>>;
    options: z.ZodObject<{
        unitType: z.ZodEnum<{
            wallSplit: "wallSplit";
            multiSplit: "multiSplit";
            ducted: "ducted";
            cassette: "cassette";
        }>;
        installType: z.ZodEnum<{
            new: "new";
            replacement: "replacement";
        }>;
        pipework: z.ZodEnum<{
            upTo5: "upTo5";
            "6to15": "6to15";
            "16to25": "16to25";
            over25: "over25";
            unsure: "unsure";
        }>;
        outdoorMounting: z.ZodEnum<{
            wallLow: "wallLow";
            wallHigh: "wallHigh";
            ground: "ground";
            roof: "roof";
        }>;
        floorLevel: z.ZodEnum<{
            ground: "ground";
            first: "first";
            second: "second";
            fourth: "fourth";
        }>;
        electrics: z.ZodEnum<{
            unsure: "unsure";
            existing: "existing";
            newCircuit: "newCircuit";
        }>;
        addOns: z.ZodDefault<z.ZodArray<z.ZodEnum<{
            wifi: "wifi";
            condensatePump: "condensatePump";
            extendedWarranty: "extendedWarranty";
            maintenancePlan: "maintenancePlan";
        }>>>;
    }, z.core.$strip>;
    website: z.ZodOptional<z.ZodString>;
    startedAt: z.ZodOptional<z.ZodNumber>;
    attribution: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
}, z.core.$strip>;
type QuoteRequest = z.infer<ReturnType<typeof buildQuoteRequestSchema>>;

/**
 * This file was auto-generated by openapi-typescript.
 * Do not make direct changes to the file.
 */

interface paths {
    "/admin/v1/services": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminServices_list"];
        put?: never;
        post: operations["AdminServices_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/services/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminServices_get"];
        put?: never;
        post?: never;
        /** Soft delete (same in-use rule as deactivation) */
        delete: operations["AdminServices_remove"];
        options?: never;
        head?: never;
        patch: operations["AdminServices_update"];
        trace?: never;
    };
    "/admin/v1/services/{id}/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Activate / deactivate. 409 SERVICE_IN_USE when open quotations or bookings exist (resend with force=true, admin only) */
        post: operations["AdminServices_changeStatus"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/services/{id}/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AdminServices_restore"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/services/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["AdminServices_reorder"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/services/{id}/pricing": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminPricing_tiers"];
        put?: never;
        post: operations["AdminPricing_createTier"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/pricing/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["AdminPricing_removeTier"];
        options?: never;
        head?: never;
        patch: operations["AdminPricing_updateTier"];
        trace?: never;
    };
    "/admin/v1/pricing/{id}/schedule": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Schedule a price change from a date (ends the current row, starts a new one atomically) */
        post: operations["AdminPricing_scheduleChange"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/pricing/{id}/history": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminPricing_history"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/discounts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminPricing_discounts"];
        put?: never;
        post: operations["AdminPricing_createDiscount"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/discounts/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["AdminPricing_removeDiscount"];
        options?: never;
        head?: never;
        patch: operations["AdminPricing_updateDiscount"];
        trace?: never;
    };
    "/admin/v1/forms": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminForms_list"];
        put?: never;
        post: operations["AdminForms_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/forms/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminForms_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["AdminForms_update"];
        trace?: never;
    };
    "/admin/v1/forms/{id}/fields": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AdminForms_addField"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/forms/fields/{fieldId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Deletes a never-published field; otherwise unpublishes it (old submissions keep their labels) */
        delete: operations["AdminForms_removeField"];
        options?: never;
        head?: never;
        /** Edit a working-copy field. Renaming a key used by a published version → 409 FIELD_KEY_LOCKED */
        patch: operations["AdminForms_updateField"];
        trace?: never;
    };
    "/admin/v1/forms/{id}/fields/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["AdminForms_reorder"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/forms/{id}/publish": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Validate the working copy and publish it as a new immutable version */
        post: operations["AdminForms_publish"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/forms/{id}/versions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminForms_versions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/forms/{id}/preview/validate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Validate sample answers against the unpublished working copy (live preview) */
        post: operations["AdminForms_preview"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/leads": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminLeads_list"];
        put?: never;
        /** Manual lead (phone/walk-in). Runs duplicate detection; may attach to an existing open lead */
        post: operations["AdminLeads_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/leads/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminLeads_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["AdminLeads_update"];
        trace?: never;
    };
    "/admin/v1/leads/{id}/notes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AdminLeads_addNote"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/quotations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Offset pagination by default; pass `cursor` (empty for the first page) for keyset pagination */
        get: operations["AdminQuotations_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/quotations/export.csv": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminQuotations_exportCsv"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/quotations/status-counts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminQuotations_statusCounts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/quotations/bulk/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Per-item results; failures do not affect the others */
        post: operations["AdminQuotations_bulkStatus"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/quotations/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminQuotations_get"];
        put?: never;
        post?: never;
        delete: operations["AdminQuotations_remove"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/quotations/{id}/attachments/{index}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Short-lived (2 min) download link for a customer upload */
        get: operations["AdminQuotations_attachment"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/quotations/{id}/pdf": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminQuotations_pdf"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/quotations/{id}/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AdminQuotations_changeStatus"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/quotations/{id}/assignee": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["AdminQuotations_assign"];
        trace?: never;
    };
    "/admin/v1/quotations/{id}/notes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AdminQuotations_addNote"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/quotations/{id}/items": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Replace priced lines using prices in effect now (new snapshot) */
        post: operations["AdminQuotations_setItems"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/quotations/{id}/reprice": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Re-price existing lines at current prices (explicit; never automatic) */
        post: operations["AdminQuotations_reprice"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/appointments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminBookings_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/appointments/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminBookings_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/appointments/{id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Cancel; inside the cutoff window the reason is recorded as an override */
        post: operations["AdminBookings_cancel"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/appointments/{id}/reschedule": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AdminBookings_reschedule"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/appointments/{id}/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AdminBookings_setStatus"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/slots": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminBookings_slots"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/slots/generate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Generate slots in local wall-clock time (DST-safe); overlapping slots are skipped */
        post: operations["AdminBookings_generate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/leads/{id}/quotations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Start a quotation for a lead (customer details come from the lead; price it with POST /quotations/:id/items) */
        post: operations["AdminPipeline_createQuotation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/quotations/{id}/appointments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Book the job for an accepted quotation: claims the slot, links quotation and lead, emails the customer */
        post: operations["AdminPipeline_scheduleJob"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/testimonials": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminTestimonials_list"];
        put?: never;
        post: operations["AdminTestimonials_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/testimonials/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminTestimonials_get"];
        put?: never;
        post?: never;
        delete: operations["AdminTestimonials_remove"];
        options?: never;
        head?: never;
        patch: operations["AdminTestimonials_update"];
        trace?: never;
    };
    "/admin/v1/testimonials/{id}/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AdminTestimonials_restore"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/testimonials/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["AdminTestimonials_reorder"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/faq-categories": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminFaqCategories_list"];
        put?: never;
        post: operations["AdminFaqCategories_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/faq-categories/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminFaqCategories_get"];
        put?: never;
        post?: never;
        delete: operations["AdminFaqCategories_remove"];
        options?: never;
        head?: never;
        patch: operations["AdminFaqCategories_update"];
        trace?: never;
    };
    "/admin/v1/faq-categories/{id}/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AdminFaqCategories_restore"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/faq-categories/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["AdminFaqCategories_reorder"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/faqs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminFaqs_list"];
        put?: never;
        post: operations["AdminFaqs_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/faqs/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminFaqs_get"];
        put?: never;
        post?: never;
        delete: operations["AdminFaqs_remove"];
        options?: never;
        head?: never;
        patch: operations["AdminFaqs_update"];
        trace?: never;
    };
    "/admin/v1/faqs/{id}/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AdminFaqs_restore"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/faqs/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["AdminFaqs_reorder"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/statistics": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminStatistics_list"];
        put?: never;
        post: operations["AdminStatistics_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/statistics/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminStatistics_get"];
        put?: never;
        post?: never;
        delete: operations["AdminStatistics_remove"];
        options?: never;
        head?: never;
        patch: operations["AdminStatistics_update"];
        trace?: never;
    };
    "/admin/v1/statistics/{id}/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AdminStatistics_restore"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/statistics/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["AdminStatistics_reorder"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/service-categories": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminServiceCategories_list"];
        put?: never;
        post: operations["AdminServiceCategories_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/service-categories/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminServiceCategories_get"];
        put?: never;
        post?: never;
        delete: operations["AdminServiceCategories_remove"];
        options?: never;
        head?: never;
        patch: operations["AdminServiceCategories_update"];
        trace?: never;
    };
    "/admin/v1/service-categories/{id}/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AdminServiceCategories_restore"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/service-categories/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["AdminServiceCategories_reorder"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/service-areas": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminServiceAreas_list"];
        put?: never;
        post: operations["AdminServiceAreas_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/service-areas/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminServiceAreas_get"];
        put?: never;
        post?: never;
        delete: operations["AdminServiceAreas_remove"];
        options?: never;
        head?: never;
        patch: operations["AdminServiceAreas_update"];
        trace?: never;
    };
    "/admin/v1/service-areas/{id}/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AdminServiceAreas_restore"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/service-areas/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["AdminServiceAreas_reorder"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/reviews": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminReviews_list"];
        put?: never;
        post: operations["AdminReviews_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/reviews/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminReviews_get"];
        put?: never;
        post?: never;
        delete: operations["AdminReviews_remove"];
        options?: never;
        head?: never;
        patch: operations["AdminReviews_update"];
        trace?: never;
    };
    "/admin/v1/reviews/{id}/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AdminReviews_restore"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/reviews/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["AdminReviews_reorder"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/reviews/{id}/moderate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Approve / reject / mark as spam */
        post: operations["ReviewModeration_moderate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/redirects": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminRedirects_list"];
        put?: never;
        post: operations["AdminRedirects_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/redirects/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminRedirects_get"];
        put?: never;
        post?: never;
        delete: operations["AdminRedirects_remove"];
        options?: never;
        head?: never;
        patch: operations["AdminRedirects_update"];
        trace?: never;
    };
    "/admin/v1/redirects/{id}/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AdminRedirects_restore"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/redirects/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["AdminRedirects_reorder"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/coverage": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Service × area matrix */
        get: operations["Coverage_matrix"];
        put: operations["Coverage_update"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/pages": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminPages_list"];
        put?: never;
        /** Create a custom page (starts as an unpublished draft) */
        post: operations["AdminPages_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/pages/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminPages_get"];
        put?: never;
        post?: never;
        delete: operations["AdminPages_remove"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/pages/{id}/draft": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Save the draft document (validated against the block schemas; rich text sanitised) */
        put: operations["AdminPages_saveDraft"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/pages/{id}/publish": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Make the draft live and record a revision */
        post: operations["AdminPages_publish"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/pages/{id}/unpublish": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AdminPages_unpublish"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/pages/{id}/discard": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Throw away unpublished changes (draft = live version) */
        post: operations["AdminPages_discard"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/pages/{id}/revisions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminPages_revisions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/pages/{id}/revisions/{revisionNo}/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Load an older version into the draft (publish to make it live) */
        post: operations["AdminPages_restore"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/pages/{id}/slug": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["AdminPages_rename"];
        trace?: never;
    };
    "/admin/v1/pages/{id}/preview-link": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Signed link that shows the draft on the real website */
        post: operations["AdminPages_previewLink"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/posts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminPosts_list"];
        put?: never;
        /** Create an article (draft) */
        post: operations["AdminPosts_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/posts/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminPosts_get"];
        put?: never;
        post?: never;
        delete: operations["AdminPosts_remove"];
        options?: never;
        head?: never;
        patch: operations["AdminPosts_update"];
        trace?: never;
    };
    "/admin/v1/posts/{id}/publish": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Publish now, or schedule with a future publishAt */
        post: operations["AdminPosts_publish"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/posts/{id}/unpublish": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AdminPosts_unpublish"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/posts/{id}/preview-link": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AdminPosts_previewLink"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/settings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminSite_settings"];
        /** Save site settings (business details, contact, hours, socials, SEO defaults) */
        put: operations["AdminSite_saveSettings"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/menus": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminSite_menus"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/menus/{key}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["AdminSite_saveMenu"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/quote-estimator": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminSite_quoteEstimator"];
        /** Save the online quote estimator (labels, prices, multipliers). Live on the website within seconds. */
        put: operations["AdminSite_saveQuoteEstimator"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/media": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminMedia_list"];
        put?: never;
        /** Step 3: add the uploaded image to the library (checked against storage) */
        post: operations["AdminMedia_register"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/media/uploads": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Step 1: get a signed upload URL for an image */
        post: operations["AdminMedia_ticket"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/media/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["AdminMedia_remove"];
        options?: never;
        head?: never;
        patch: operations["AdminMedia_update"];
        trace?: never;
    };
    "/public/v1/layout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Site settings, menus and nav data for the header and footer */
        get: operations["PublicCms_layout"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/quote-estimator": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Online quote estimator: option labels, price ranges (£) and cooling-load rules */
        get: operations["PublicCms_quoteEstimator"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/pages/{slug}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Published page: SEO + visible blocks */
        get: operations["PublicCms_page"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/posts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["PublicCms_posts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/posts/{slug}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["PublicCms_post"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/redirects": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["PublicCms_redirects"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/sitemap": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["PublicCms_sitemap"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/preview/pages/{slug}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Draft page for a signed preview link (token from the admin portal) */
        get: operations["PublicCms_previewPage"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/preview/posts/{slug}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["PublicCms_previewPost"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/services": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["PublicContent_services"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/services/{slug}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Service with current pricing tiers, automatic offers, covered areas and FAQs */
        get: operations["PublicContent_service"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/areas": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["PublicContent_areas"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/areas/{slug}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["PublicContent_area"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/testimonials": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["PublicContent_testimonials"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/reviews": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["PublicContent_reviews"];
        put?: never;
        /** Submit a review (goes to the moderation queue) */
        post: operations["PublicEngagement_review"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/reviews/summary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["PublicContent_reviewSummary"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/faqs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["PublicContent_faqs"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/statistics": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["PublicContent_statistics"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/forms/{key}/uploads": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Signed upload URL for one file of a `file` field. PUT the bytes there, then put {path,name,size,mime} in the answer */
        post: operations["PublicForms_upload"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/forms/{key}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Current published form schema. Render it, then submit with its versionId */
        get: operations["PublicForms_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/forms/{key}/submissions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Submit answers. Validated server-side against the submitted (or recently replaced) version */
        post: operations["PublicForms_submission"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/availability": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["PublicEngagement_availability"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/bookings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["PublicEngagement_book"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/bookings/{reference}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["PublicEngagement_cancel"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/bookings/{reference}/reschedule": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["PublicEngagement_reschedule"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/leads": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Contact form or callback request */
        post: operations["PublicEngagement_lead"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/quote-requests": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Submit the instant quote wizard: creates a priced quotation (channel website_quote) and links a lead
         * @description Fields and options follow Quote estimator → Quote form. The price is always recalculated on the server.
         */
        post: operations["PublicQuoteRequests_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/v1/quote-requests/email-estimate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Email the visitor their instant estimate (before they request a survey): records a lead and sends a fixed template
         * @description Same property, room and option fields as a quote request, plus contact.firstName, contact.email and contact.consent. The price is recalculated on the server.
         */
        post: operations["PublicQuoteRequests_sendEstimate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/health": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Liveness: process is up. */
        get: operations["Health_health"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/ready": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Readiness: database reachable (load balancers route traffic only when ready). */
        get: operations["Health_ready"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Current admin (role drives UI visibility) */
        get: operations["AdminSystem_me"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/dashboard": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminSystem_metrics"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/users": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminSystem_users"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/users/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["AdminSystem_updateUser"];
        trace?: never;
    };
    "/admin/v1/users/invite": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Sends a Supabase invite email and pre-creates the admin profile with the chosen role. */
        post: operations["AdminSystem_invite"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/audit-logs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AdminSystem_audit"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/notifications": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Latest notifications and the unread count for the signed-in admin */
        get: operations["AdminNotifications_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/admin/v1/notifications/seen": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Mark everything up to now as read */
        post: operations["AdminNotifications_markSeen"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
interface components {
    schemas: {
        MediaDto: {
            /** Format: uri */
            url: string;
            /** @default  */
            alt: string;
            /**
             * @default image
             * @enum {string}
             */
            kind: "image" | "video";
        };
        ServiceResponse: {
            /** @enum {string} */
            status: "draft" | "active" | "inactive";
            id: string;
            categoryId: string | null;
            slug: string;
            name: string;
            summary: string;
            description: string;
            icon: string | null;
            media: components["schemas"]["MediaDto"][];
            benefits: string[];
            seo: {
                [key: string]: unknown;
            };
            isFeatured: boolean;
            sortOrder: number;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
            /** Format: date-time */
            deletedAt: string | null;
            version: number;
        };
        ServicePageResponse: {
            items: components["schemas"]["ServiceResponse"][];
            page: number;
            pageSize: number;
            total: number;
            totalPages: number;
        };
        CreateServiceDto: {
            /**
             * @description Built-in illustration shown next to this service on the website
             * @enum {string}
             */
            scene?: "remote" | "angled" | "outdoor" | "service" | "van" | "office";
            /** @enum {string} */
            status?: "draft" | "active";
            name: string;
            /** @description Generated from the name when omitted */
            slug?: string;
            /** Format: uuid */
            categoryId?: string | null;
            summary?: string;
            description?: string;
            /** @description lucide icon name */
            icon?: string | null;
            media?: components["schemas"]["MediaDto"][];
            benefits?: string[];
            seo?: {
                [key: string]: unknown;
            };
            isFeatured?: boolean;
            sortOrder?: number;
        };
        UpdateServiceDto: {
            /**
             * @description Built-in illustration shown next to this service on the website
             * @enum {string}
             */
            scene?: "remote" | "angled" | "outdoor" | "service" | "van" | "office";
            name?: string;
            /** @description Generated from the name when omitted */
            slug?: string;
            /** Format: uuid */
            categoryId?: string | null;
            summary?: string;
            description?: string;
            /** @description lucide icon name */
            icon?: string | null;
            media?: components["schemas"]["MediaDto"][];
            benefits?: string[];
            seo?: {
                [key: string]: unknown;
            };
            isFeatured?: boolean;
            sortOrder?: number;
            /** @description Current version (optimistic locking) */
            version: number;
        };
        ChangeServiceStatusDto: {
            /** @enum {string} */
            status: "draft" | "active" | "inactive";
            version: number;
            /** @description Deactivate even with open quotations/bookings (role ≥ admin) */
            force?: boolean;
        };
        DeleteServiceDto: {
            version: number;
            force?: boolean;
        };
        VersionDto: {
            version: number;
        };
        ReorderItemDto: {
            /** Format: uuid */
            id: string;
            sortOrder: number;
        };
        ReorderDto: {
            items: components["schemas"]["ReorderItemDto"][];
        };
        PricingTierResponse: {
            /** @enum {string} */
            unit: "fixed" | "from" | "per_unit" | "per_hour" | "per_day" | "per_kw" | "per_room";
            id: string;
            serviceId: string;
            tierCode: string;
            name: string;
            description: string;
            currency: string;
            amountMinor: number;
            maxAmountMinor: number | null;
            minQuantity: number;
            features: string[];
            isDefault: boolean;
            isActive: boolean;
            sortOrder: number;
            /** Format: date-time */
            effectiveFrom: string;
            /** Format: date-time */
            effectiveTo: string | null;
            version: number;
        };
        CreatePricingTierDto: {
            /** @enum {string} */
            unit?: "fixed" | "from" | "per_unit" | "per_hour" | "per_day" | "per_kw" | "per_room";
            tierCode: string;
            name: string;
            description?: string;
            currency?: string;
            /** @description Price in minor units (pence) */
            amountMinor: number;
            maxAmountMinor?: number | null;
            minQuantity?: number;
            features?: string[];
            isDefault?: boolean;
            sortOrder?: number;
            /** @description Defaults to now. A future date schedules the price. */
            effectiveFrom?: string;
            effectiveTo?: string | null;
        };
        UpdatePricingTierDto: {
            /** @enum {string} */
            unit?: "fixed" | "from" | "per_unit" | "per_hour" | "per_day" | "per_kw" | "per_room";
            name?: string;
            description?: string;
            currency?: string;
            /** @description Price in minor units (pence) */
            amountMinor?: number;
            maxAmountMinor?: number | null;
            minQuantity?: number;
            features?: string[];
            isDefault?: boolean;
            sortOrder?: number;
            /** @description Defaults to now. A future date schedules the price. */
            effectiveFrom?: string;
            effectiveTo?: string | null;
            version: number;
            isActive?: boolean;
        };
        SchedulePriceChangeDto: {
            amountMinor: number;
            maxAmountMinor?: number | null;
            effectiveFrom: string;
            version: number;
        };
        DiscountResponse: {
            /** @enum {string} */
            kind: "percent" | "fixed";
            id: string;
            serviceId: string | null;
            pricingId: string | null;
            name: string;
            code: string | null;
            value: number;
            /** Format: date-time */
            validFrom: string;
            /** Format: date-time */
            validTo: string | null;
            priority: number;
            stackable: boolean;
            isActive: boolean;
        };
        CreateDiscountDto: {
            /** Format: uuid */
            serviceId?: string | null;
            /** Format: uuid */
            pricingId?: string | null;
            name: string;
            /** @description Leave empty for automatic discounts */
            code?: string | null;
            /** @enum {string} */
            kind: "percent" | "fixed";
            /** @description percent: (0,100]; fixed: minor units */
            value: number;
            validFrom: string;
            validTo?: string | null;
            priority?: number;
            stackable?: boolean;
            isActive?: boolean;
        };
        DiscountWithWarningsResponse: {
            /** @enum {string} */
            kind: "percent" | "fixed";
            /** @description Other non-stackable discounts competing in the same scope and period */
            conflicts: components["schemas"]["DiscountResponse"][];
            id: string;
            serviceId: string | null;
            pricingId: string | null;
            name: string;
            code: string | null;
            value: number;
            /** Format: date-time */
            validFrom: string;
            /** Format: date-time */
            validTo: string | null;
            priority: number;
            stackable: boolean;
            isActive: boolean;
        };
        UpdateDiscountDto: {
            /** Format: uuid */
            serviceId?: string | null;
            /** Format: uuid */
            pricingId?: string | null;
            name?: string;
            /** @description Leave empty for automatic discounts */
            code?: string | null;
            /** @enum {string} */
            kind?: "percent" | "fixed";
            /** @description percent: (0,100]; fixed: minor units */
            value?: number;
            validFrom?: string;
            validTo?: string | null;
            priority?: number;
            stackable?: boolean;
            isActive?: boolean;
        };
        FormSummaryResponse: {
            fieldCount: number;
            latestVersionNo: number | null;
            id: string;
            key: string;
            name: string;
            description: string;
            successMessage: string;
            currentVersionId: string | null;
            isActive: boolean;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
            version: number;
        };
        FieldOptionDto: {
            value: string;
            label: string;
        };
        FieldValidationDto: {
            required?: boolean;
            min?: number;
            max?: number;
            step?: number;
            minLength?: number;
            maxLength?: number;
            pattern?: string;
            patternMessage?: string;
            minSelected?: number;
            maxSelected?: number;
            /** @description YYYY-MM-DD or "today" */
            minDate?: string;
            maxDate?: string;
            maxFiles?: number;
            maxFileSizeMb?: number;
            accept?: string[];
        };
        ConditionRuleDto: {
            /** @enum {string} */
            op: "eq" | "neq" | "in" | "not_in" | "gt" | "gte" | "lt" | "lte" | "truthy" | "falsy";
            /** @description string | number | boolean | array */
            value?: string | number | boolean | string[];
            field: string;
        };
        FieldConditionsDto: {
            /** @enum {string} */
            mode: "all" | "any";
            rules: components["schemas"]["ConditionRuleDto"][];
        };
        FormFieldResponse: {
            /** @enum {string} */
            type: "text" | "textarea" | "email" | "phone" | "number" | "select" | "multi_select" | "radio" | "checkbox" | "date" | "file" | "postcode";
            options: components["schemas"]["FieldOptionDto"][];
            /** @enum {string|null} */
            mapsTo: "customer_name" | "email" | "phone" | "postcode" | "service_id" | "area_id" | "message" | null;
            /** @enum {string} */
            width: "full" | "half";
            id: string;
            formId: string;
            key: string;
            label: string;
            placeholder: string;
            helpText: string;
            validation: components["schemas"]["FieldValidationDto"];
            conditions: components["schemas"]["FieldConditionsDto"] | null;
            sortOrder: number;
            isPublished: boolean;
            version: number;
            /** @description True when the key appears in a published version (cannot be renamed or deleted) */
            keyLocked: boolean;
        };
        FormDetailResponse: {
            fields: components["schemas"]["FormFieldResponse"][];
            /** @description Working copy differs from the current published version */
            hasUnpublishedChanges: boolean;
            latestVersionNo: number | null;
            id: string;
            key: string;
            name: string;
            description: string;
            successMessage: string;
            currentVersionId: string | null;
            isActive: boolean;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
            version: number;
        };
        CreateFormDto: {
            key: string;
            name: string;
            description?: string;
            successMessage?: string;
        };
        FormResponse: {
            id: string;
            key: string;
            name: string;
            description: string;
            successMessage: string;
            currentVersionId: string | null;
            isActive: boolean;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
            version: number;
        };
        UpdateFormDto: {
            name?: string;
            description?: string;
            successMessage?: string;
            version: number;
            isActive?: boolean;
        };
        CreateFieldDto: {
            /** @enum {string} */
            type: "text" | "textarea" | "email" | "phone" | "number" | "select" | "multi_select" | "radio" | "checkbox" | "date" | "file" | "postcode";
            /** @enum {string|null} */
            mapsTo?: "customer_name" | "email" | "phone" | "postcode" | "service_id" | "area_id" | "message" | null;
            /** @description snake_case machine name; stored answers are keyed by it */
            key: string;
            label: string;
            placeholder?: string;
            helpText?: string;
            options?: components["schemas"]["FieldOptionDto"][];
            validation?: components["schemas"]["FieldValidationDto"];
            conditions?: components["schemas"]["FieldConditionsDto"] | null;
            /** @enum {string} */
            width?: "full" | "half";
            sortOrder?: number;
            isPublished?: boolean;
        };
        UpdateFieldDto: {
            /** @enum {string} */
            type?: "text" | "textarea" | "email" | "phone" | "number" | "select" | "multi_select" | "radio" | "checkbox" | "date" | "file" | "postcode";
            /** @enum {string|null} */
            mapsTo?: "customer_name" | "email" | "phone" | "postcode" | "service_id" | "area_id" | "message" | null;
            /** @description snake_case machine name; stored answers are keyed by it */
            key?: string;
            label?: string;
            placeholder?: string;
            helpText?: string;
            options?: components["schemas"]["FieldOptionDto"][];
            validation?: components["schemas"]["FieldValidationDto"];
            conditions?: components["schemas"]["FieldConditionsDto"] | null;
            /** @enum {string} */
            width?: "full" | "half";
            sortOrder?: number;
            isPublished?: boolean;
            version: number;
        };
        PublishFormDto: {
            /** @description Shown in version history */
            changelog?: string;
            /** @description quotation_forms.version, guards against publishing a form someone else is editing */
            version: number;
        };
        FormVersionResponse: {
            /** @description FormSchema (see @nxtgen/shared-types) */
            schema: {
                [key: string]: unknown;
            };
            id: string;
            formId: string;
            versionNo: number;
            checksum: string;
            changelog: string;
            /** Format: date-time */
            publishedAt: string;
            publishedBy: string | null;
        };
        ValidatePreviewDto: {
            answers: {
                [key: string]: unknown;
            };
        };
        PreviewValidationResponse: {
            values: {
                [key: string]: unknown;
            };
            errors: {
                [key: string]: string[];
            };
            valid: boolean;
            unknownKeys: string[];
        };
        ActivityNoteResponse: {
            id: string;
            kind: string;
            body: string;
            meta: {
                [key: string]: unknown;
            };
            authorId: string | null;
            authorName: string | null;
            /** Format: date-time */
            createdAt: string;
        };
        LeadQuotationSummary: {
            /** @enum {string} */
            status: "new" | "in_review" | "quoted" | "accepted" | "rejected" | "expired";
            /** @enum {string} */
            channel: "website_quote" | "quote_form" | "phone" | "email" | "referral" | "walk_in" | "other";
            /** @enum {string|null} */
            jobStage: "to_schedule" | "scheduled" | "completed" | null;
            id: string;
            reference: string;
            totalMinor: number;
            currency: string;
            /** Format: date-time */
            submittedAt: string;
            validUntil: string | null;
        };
        LeadAppointmentSummary: {
            /** @enum {string} */
            status: "pending" | "confirmed" | "completed" | "cancelled" | "no_show";
            id: string;
            reference: string;
            /** Format: date-time */
            startsAt: string;
            /** Format: date-time */
            endsAt: string;
            quotationId: string | null;
        };
        LeadDetailResponse: {
            /** @enum {string} */
            source: "quote_form" | "contact_form" | "callback" | "booking" | "review" | "phone" | "email" | "referral" | "manual" | "other";
            /** @enum {string} */
            status: "new" | "contacted" | "qualified" | "proposal" | "won" | "lost" | "duplicate";
            activity: components["schemas"]["ActivityNoteResponse"][];
            quotations: components["schemas"]["LeadQuotationSummary"][];
            appointments: components["schemas"]["LeadAppointmentSummary"][];
            /** @description true once the lead has a quotation or booking: its status then follows them and can't be set by hand */
            statusAutomatic: boolean;
            id: string;
            fullName: string;
            email: string | null;
            phone: string | null;
            phoneE164: string | null;
            postcode: string | null;
            message: string;
            attribution: {
                [key: string]: unknown;
            };
            lostReason: string | null;
            score: number;
            assignedTo: string | null;
            duplicateOfId: string | null;
            serviceId: string | null;
            areaId: string | null;
            submissionCount: number;
            /** Format: date-time */
            lastSubmittedAt: string;
            /** Format: date-time */
            lastContactedAt: string | null;
            convertedQuotationId: string | null;
            convertedAppointmentId: string | null;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
            version: number;
        };
        CreateLeadDto: {
            /** @enum {string} */
            source?: "quote_form" | "contact_form" | "callback" | "booking" | "review" | "phone" | "email" | "referral" | "manual" | "other";
            fullName: string;
            /** Format: email */
            email?: string;
            phone?: string;
            postcode?: string;
            message?: string;
            /** Format: uuid */
            serviceId?: string;
        };
        UpdateLeadDto: {
            /** @enum {string} */
            status?: "new" | "contacted" | "qualified" | "proposal" | "won" | "lost" | "duplicate";
            version: number;
            /** Format: uuid */
            assignedTo?: string | null;
            score?: number;
            lostReason?: string;
        };
        LeadResponse: {
            /** @enum {string} */
            source: "quote_form" | "contact_form" | "callback" | "booking" | "review" | "phone" | "email" | "referral" | "manual" | "other";
            /** @enum {string} */
            status: "new" | "contacted" | "qualified" | "proposal" | "won" | "lost" | "duplicate";
            id: string;
            fullName: string;
            email: string | null;
            phone: string | null;
            phoneE164: string | null;
            postcode: string | null;
            message: string;
            attribution: {
                [key: string]: unknown;
            };
            lostReason: string | null;
            score: number;
            assignedTo: string | null;
            duplicateOfId: string | null;
            serviceId: string | null;
            areaId: string | null;
            submissionCount: number;
            /** Format: date-time */
            lastSubmittedAt: string;
            /** Format: date-time */
            lastContactedAt: string | null;
            convertedQuotationId: string | null;
            convertedAppointmentId: string | null;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
            version: number;
        };
        AddNoteDto: {
            body: string;
            /** @enum {string} */
            kind?: "note" | "call" | "email";
        };
        QuotationResponse: {
            /** @enum {string} */
            status: "new" | "in_review" | "quoted" | "accepted" | "rejected" | "expired";
            /** @enum {string} */
            channel: "website_quote" | "quote_form" | "phone" | "email" | "referral" | "walk_in" | "other";
            answers: {
                [key: string]: unknown;
            };
            attachments: Record<string, never>[];
            id: string;
            reference: string;
            formId: string | null;
            formVersionId: string | null;
            leadId: string | null;
            serviceId: string | null;
            areaId: string | null;
            customerName: string;
            email: string | null;
            phone: string | null;
            postcode: string | null;
            message: string;
            currency: string;
            subtotalMinor: number;
            discountMinor: number;
            totalMinor: number;
            validUntil: string | null;
            assignedTo: string | null;
            attribution: {
                [key: string]: unknown;
            };
            /** Format: date-time */
            submittedAt: string;
            /** Format: date-time */
            quotedAt: string | null;
            /** Format: date-time */
            decidedAt: string | null;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
            version: number;
        };
        QuotationPageResponse: {
            items: components["schemas"]["QuotationResponse"][];
            page?: number;
            pageSize?: number;
            total?: number;
            totalPages?: number;
            /** @description Present for cursor pagination */
            nextCursor?: string | null;
        };
        BulkQuotationStatusDto: {
            /** @enum {string} */
            status: "new" | "in_review" | "quoted" | "accepted" | "rejected" | "expired";
            ids: string[];
        };
        BulkResultResponse: {
            failed: {
                id?: string;
                error?: Record<string, never>;
            }[];
            succeeded: string[];
        };
        QuotationItemResponse: {
            /** @description Frozen pricing at quote time */
            snapshot: {
                [key: string]: unknown;
            };
            id: string;
            serviceId: string | null;
            pricingId: string | null;
            description: string;
            quantity: number;
            unit: string;
            unitAmountMinor: number;
            discountMinor: number;
            lineTotalMinor: number;
            sortOrder: number;
        };
        AppointmentResponse: {
            /** @enum {string} */
            status: "pending" | "confirmed" | "completed" | "cancelled" | "no_show";
            id: string;
            reference: string;
            /** @description The lead this job belongs to */
            leadId: string | null;
            /** @description The accepted quotation this job carries out, when booked from one */
            quotationId: string | null;
            serviceId: string;
            slotId: string | null;
            /** Format: date-time */
            startsAt: string;
            /** Format: date-time */
            endsAt: string;
            customerTimezone: string;
            customerName: string;
            email: string | null;
            phone: string | null;
            postcode: string | null;
            version: number;
        };
        QuotationDetailResponse: {
            /** @enum {string} */
            status: "new" | "in_review" | "quoted" | "accepted" | "rejected" | "expired";
            /** @enum {string} */
            channel: "website_quote" | "quote_form" | "phone" | "email" | "referral" | "walk_in" | "other";
            answers: {
                [key: string]: unknown;
            };
            attachments: Record<string, never>[];
            items: components["schemas"]["QuotationItemResponse"][];
            activity: components["schemas"]["ActivityNoteResponse"][];
            /** @description Jobs booked to carry this quotation out (BUSINESS-RULES #20), newest first */
            appointments: components["schemas"]["AppointmentResponse"][];
            /**
             * @description Where the job stands once accepted; null before acceptance
             * @enum {string|null}
             */
            jobStage: "to_schedule" | "scheduled" | "completed" | null;
            /** @description Allowed next statuses */
            nextStatuses: ("new" | "in_review" | "quoted" | "accepted" | "rejected" | "expired")[];
            /** @description The schema the customer filled in, for rendering answers with labels */
            formVersion: components["schemas"]["FormVersionResponse"] | null;
            lead: components["schemas"]["LeadResponse"] | null;
            id: string;
            reference: string;
            formId: string | null;
            formVersionId: string | null;
            leadId: string | null;
            serviceId: string | null;
            areaId: string | null;
            customerName: string;
            email: string | null;
            phone: string | null;
            postcode: string | null;
            message: string;
            currency: string;
            subtotalMinor: number;
            discountMinor: number;
            totalMinor: number;
            validUntil: string | null;
            assignedTo: string | null;
            attribution: {
                [key: string]: unknown;
            };
            /** Format: date-time */
            submittedAt: string;
            /** Format: date-time */
            quotedAt: string | null;
            /** Format: date-time */
            decidedAt: string | null;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
            version: number;
        };
        SignedUrlResponse: {
            url: string;
            expiresInSeconds: number;
        };
        ChangeQuotationStatusDto: {
            /** @enum {string} */
            status: "new" | "in_review" | "quoted" | "accepted" | "rejected" | "expired";
            version: number;
            /** @description YYYY-MM-DD, used when moving to `quoted` */
            validUntil?: string;
            note?: string;
        };
        AssignQuotationDto: {
            version: number;
            /** Format: uuid */
            assignedTo: string | null;
        };
        QuotationLineInputDto: {
            /** Format: uuid */
            pricingId: string;
            quantity?: number;
            description?: string;
        };
        SetQuotationItemsDto: {
            version: number;
            items: components["schemas"]["QuotationLineInputDto"][];
            discountCode?: string;
        };
        RepriceQuotationDto: {
            version: number;
        };
        AdminCancelDto: {
            version: number;
            reason: string;
        };
        AdminRescheduleDto: {
            version: number;
            /** Format: uuid */
            slotId: string;
            /** @description Required when inside the cutoff window */
            reason?: string;
        };
        AdminAppointmentStatusDto: {
            /** @enum {string} */
            status: "confirmed" | "completed" | "no_show";
            version: number;
        };
        SlotResponse: {
            id: string;
            resourceKey: string;
            serviceId: string | null;
            /** Format: date-time */
            startsAt: string;
            /** Format: date-time */
            endsAt: string;
            timezone: string;
            capacity: number;
            bookedCount: number;
            isBlocked: boolean;
        };
        GenerateSlotsDto: {
            fromDate: string;
            toDate: string;
            /** @description ISO weekdays 1=Mon … 7=Sun */
            weekdays: number[];
            /** @description Local wall-clock start times, HH:mm */
            times: string[];
            durationMinutes: number;
            timezone?: string;
            resourceKey?: string;
            /** Format: uuid */
            serviceId?: string | null;
            capacity?: number;
        };
        CreateLeadQuotationDto: {
            /**
             * Format: uuid
             * @description Defaults to the lead's service.
             */
            serviceId?: string;
            /** @description What the customer asked for, in the team's words. */
            message?: string;
        };
        ScheduleJobDto: {
            /** @description The quotation's current version (optimistic locking). */
            version: number;
            /** Format: uuid */
            slotId: string;
            /**
             * Format: uuid
             * @description Service for the job; defaults to the quotation's service.
             */
            serviceId?: string;
            /** @description Visible to the team on the job (access, parking, parts to bring…). */
            notes?: string;
        };
        CreateTestimonialDto: {
            authorName: string;
            authorTitle?: string;
            company?: string;
            location?: string;
            /** Format: uri */
            avatarUrl?: string | null;
            quote: string;
            rating?: number | null;
            /** Format: uuid */
            serviceId?: string | null;
            isFeatured?: boolean;
            isPublished?: boolean;
            sortOrder?: number;
        };
        UpdateTestimonialDto: {
            authorName?: string;
            authorTitle?: string;
            company?: string;
            location?: string;
            /** Format: uri */
            avatarUrl?: string | null;
            quote?: string;
            rating?: number | null;
            /** Format: uuid */
            serviceId?: string | null;
            isFeatured?: boolean;
            isPublished?: boolean;
            sortOrder?: number;
            version: number;
        };
        CreateFaqCategoryDto: {
            name: string;
            slug: string;
            sortOrder?: number;
            isPublished?: boolean;
        };
        UpdateFaqCategoryDto: {
            name?: string;
            slug?: string;
            sortOrder?: number;
            isPublished?: boolean;
            version: number;
        };
        CreateFaqDto: {
            /** @enum {string} */
            status?: "draft" | "published" | "archived";
            /** Format: uuid */
            categoryId?: string | null;
            /** Format: uuid */
            serviceId?: string | null;
            question: string;
            answer: string;
            sortOrder?: number;
        };
        UpdateFaqDto: {
            /** @enum {string} */
            status?: "draft" | "published" | "archived";
            /** Format: uuid */
            categoryId?: string | null;
            /** Format: uuid */
            serviceId?: string | null;
            question?: string;
            answer?: string;
            sortOrder?: number;
            version: number;
        };
        CreateStatisticDto: {
            key: string;
            label: string;
            /** @enum {string} */
            source: "manual" | "computed";
            value?: number | null;
            metric?: string | null;
            prefix?: string;
            suffix?: string;
            decimals?: number;
            sortOrder?: number;
            isVisible?: boolean;
        };
        UpdateStatisticDto: {
            key?: string;
            label?: string;
            /** @enum {string} */
            source?: "manual" | "computed";
            value?: number | null;
            metric?: string | null;
            prefix?: string;
            suffix?: string;
            decimals?: number;
            sortOrder?: number;
            isVisible?: boolean;
            version: number;
        };
        CreateServiceCategoryDto: {
            name: string;
            slug: string;
            description?: string;
            sortOrder?: number;
            isActive?: boolean;
        };
        UpdateServiceCategoryDto: {
            name?: string;
            slug?: string;
            description?: string;
            sortOrder?: number;
            isActive?: boolean;
            version: number;
        };
        CreateServiceAreaDto: {
            /** @enum {string} */
            kind: "region" | "city" | "zone" | "postcode_district";
            /** Format: uuid */
            parentId?: string | null;
            name: string;
            slug: string;
            /** @description Outward codes or areas, e.g. NG1, NG10, DE */
            postcodePrefixes?: string[];
            intro?: string;
            /** @description e.g. "15 minutes" */
            driveTime?: string;
            highlights?: string[];
            seo?: {
                [key: string]: unknown;
            };
            isActive?: boolean;
            sortOrder?: number;
        };
        UpdateServiceAreaDto: {
            /** @enum {string} */
            kind?: "region" | "city" | "zone" | "postcode_district";
            /** Format: uuid */
            parentId?: string | null;
            name?: string;
            slug?: string;
            /** @description Outward codes or areas, e.g. NG1, NG10, DE */
            postcodePrefixes?: string[];
            intro?: string;
            /** @description e.g. "15 minutes" */
            driveTime?: string;
            highlights?: string[];
            seo?: {
                [key: string]: unknown;
            };
            isActive?: boolean;
            sortOrder?: number;
            version: number;
        };
        CreateReviewDto: {
            authorName: string;
            /** Format: email */
            authorEmail?: string;
            authorLocation?: string;
            rating: number;
            title?: string;
            body: string;
            /** Format: uuid */
            serviceId?: string | null;
            /** @enum {string} */
            source?: "website" | "google" | "facebook" | "checkatrade" | "trustpilot" | "other";
            /** Format: uri */
            externalUrl?: string;
        };
        UpdateReviewDto: {
            authorName?: string;
            /** Format: email */
            authorEmail?: string;
            authorLocation?: string;
            rating?: number;
            title?: string;
            body?: string;
            /** Format: uuid */
            serviceId?: string | null;
            /** @enum {string} */
            source?: "website" | "google" | "facebook" | "checkatrade" | "trustpilot" | "other";
            /** Format: uri */
            externalUrl?: string;
            version: number;
        };
        ModerateReviewDto: {
            /** @enum {string} */
            status: "pending" | "approved" | "rejected";
            version: number;
            isSpam?: boolean;
            rejectionReason?: string;
        };
        CreateRedirectDto: {
            /** @description Old path on this site, e.g. /old-page */
            fromPath: string;
            /** @description New path (/services) or full URL */
            toPath: string;
            /** @enum {number} */
            statusCode?: 301 | 302 | 307 | 308;
            isActive?: boolean;
            note?: string;
        };
        UpdateRedirectDto: {
            /** @description Old path on this site, e.g. /old-page */
            fromPath?: string;
            /** @description New path (/services) or full URL */
            toPath?: string;
            /** @enum {number} */
            statusCode?: 301 | 302 | 307 | 308;
            isActive?: boolean;
            note?: string;
            version: number;
        };
        CoverageCellDto: {
            /** Format: uuid */
            serviceId: string;
            /** Format: uuid */
            areaId: string;
            isEnabled: boolean;
            leadTimeDays?: number;
            surchargeMinor?: number;
            notes?: string;
        };
        UpdateCoverageDto: {
            cells: components["schemas"]["CoverageCellDto"][];
        };
        PageSummaryResponse: {
            /** @enum {string} */
            kind: "system" | "custom";
            /** @enum {string} */
            status: "draft" | "published" | "changed";
            id: string;
            slug: string;
            /** @description Website URL */
            path: string;
            title: string;
            blockCount: number;
            /** Format: date-time */
            publishedAt: string | null;
            /** Format: date-time */
            updatedAt: string;
            version: number;
        };
        CreatePageDto: {
            title: string;
            /** @description URL of the new page: lowercase words separated by hyphens (becomes /<slug>) */
            slug: string;
        };
        PageDetailResponse: {
            /** @enum {string} */
            kind: "system" | "custom";
            /** @enum {string} */
            status: "draft" | "published" | "changed";
            /** @description PageDocument (see pageDocumentSchema in @nxtgen/shared-types) */
            draft: {
                [key: string]: unknown;
            };
            published: {
                [key: string]: unknown;
            } | null;
            id: string;
            slug: string;
            /** @description Website URL */
            path: string;
            title: string;
            blockCount: number;
            /** Format: date-time */
            publishedAt: string | null;
            /** Format: date-time */
            updatedAt: string;
            version: number;
        };
        PublishPageDto: {
            version: number;
            /** @description Shown in the revision history, e.g. "Updated summer offer" */
            note?: string;
        };
        PageVersionDto: {
            version: number;
        };
        PageRevisionResponse: {
            revisionNo: number;
            note: string;
            /** Format: date-time */
            createdAt: string;
            authorName: string | null;
        };
        RenamePageDto: {
            version: number;
            slug: string;
        };
        PreviewLinkResponse: {
            /** @description Open this URL to see the draft on the real website (valid for 1 hour) */
            url: string;
            expiresAt: string;
        };
        PostResponse: {
            /** @enum {string} */
            status: "draft" | "scheduled" | "published" | "archived";
            seo: {
                [key: string]: unknown;
            };
            id: string;
            slug: string;
            title: string;
            excerpt: string;
            /** @description Sanitised HTML */
            body: string;
            coverUrl: string | null;
            coverAlt: string;
            category: string;
            tags: string[];
            authorName: string;
            /** Format: date-time */
            publishedAt: string | null;
            readingMinutes: number;
            /** Format: date-time */
            updatedAt: string;
            version: number;
        };
        PostPageResponse: {
            items: components["schemas"]["PostResponse"][];
            page: number;
            pageSize: number;
            total: number;
            totalPages: number;
        };
        PublishPostDto: {
            version: number;
            /** @description Leave empty to publish now; a future date schedules the post */
            publishAt?: string;
        };
        PostVersionDto: {
            version: number;
        };
        SiteSettingsResponse: {
            /** @description SiteSettings (siteSettingsSchema in @nxtgen/shared-types) */
            data: {
                [key: string]: unknown;
            };
            version: number;
            /** Format: date-time */
            updatedAt: string;
        };
        MenuResponse: {
            data: {
                [key: string]: unknown;
            }[];
            version: number;
            /** Format: date-time */
            updatedAt: string;
        };
        MenusResponse: {
            header: components["schemas"]["MenuResponse"];
            topbar: components["schemas"]["MenuResponse"];
            footer: components["schemas"]["MenuResponse"];
        };
        QuoteEstimatorResponse: {
            /** @description QuoteEstimator (quoteEstimatorSchema in @nxtgen/shared-types) */
            data: {
                [key: string]: unknown;
            };
            version: number;
            /** Format: date-time */
            updatedAt: string;
        };
        MediaResponse: {
            id: string;
            path: string;
            url: string;
            fileName: string;
            mime: string;
            sizeBytes: number;
            width: number | null;
            height: number | null;
            alt: string;
            /** Format: date-time */
            createdAt: string;
            version: number;
        };
        MediaPageResponse: {
            items: components["schemas"]["MediaResponse"][];
            page: number;
            pageSize: number;
            total: number;
            totalPages: number;
        };
        RequestMediaUploadDto: {
            /** @enum {string} */
            mime: "image/jpeg" | "image/png" | "image/webp" | "image/svg+xml" | "image/avif";
            fileName: string;
            size: number;
        };
        MediaTicketResponse: {
            /** @description Permanent public URL once uploaded */
            publicUrl: string;
            /** @description Put this object in the form answer once the PUT succeeds */
            path: string;
            /** @description PUT the file bytes here (Content-Type = mime). Valid for about 2 hours */
            uploadUrl: string;
            token: string;
        };
        RegisterMediaDto: {
            /** @enum {string} */
            mime: "image/jpeg" | "image/png" | "image/webp" | "image/svg+xml" | "image/avif";
            /** @description `path` returned by POST /admin/v1/media/uploads, after the file was PUT to the upload URL */
            path: string;
            fileName: string;
            sizeBytes: number;
            width?: number;
            height?: number;
            /** @description Describe the image for screen readers and Google Images */
            alt: string;
        };
        UpdateMediaDto: {
            version: number;
            alt: string;
        };
        PublicNavService: {
            slug: string;
            name: string;
            icon: string | null;
            summary: string;
        };
        PublicNavArea: {
            slug: string;
            name: string;
        };
        PublicNav: {
            services: components["schemas"]["PublicNavService"][];
            areas: components["schemas"]["PublicNavArea"][];
        };
        PublicLayoutResponse: {
            /** @description SiteSettings (siteSettingsSchema in @nxtgen/shared-types) */
            settings: {
                [key: string]: unknown;
            };
            /** @description header, topbar, footer: MenuItem[] */
            menus: {
                [key: string]: Record<string, never>[];
            };
            nav: components["schemas"]["PublicNav"];
        };
        PublicQuoteEstimator: {
            /** @description QuoteEstimator (quoteEstimatorSchema in @nxtgen/shared-types): labels, [min, max] prices in £, multipliers */
            data: {
                [key: string]: unknown;
            };
        };
        PublicSeo: {
            title?: string;
            description?: string;
            canonical?: string;
            ogImage?: string;
            noindex?: boolean;
        };
        PublicPageResponse: {
            seo: components["schemas"]["PublicSeo"];
            /** @description Ordered blocks; shape per type is defined by blockSchema in @nxtgen/shared-types */
            blocks: {
                [key: string]: unknown;
            }[];
            slug: string;
            /** @description Site-relative URL of the page (home = "/") */
            path: string;
            title: string;
            publishedAt: string | null;
            updatedAt: string;
        };
        PublicPost: {
            seo: components["schemas"]["PublicSeo"];
            slug: string;
            title: string;
            excerpt: string;
            /** @description Sanitised HTML */
            body: string;
            coverUrl: string | null;
            coverAlt: string;
            category: string;
            tags: string[];
            authorName: string;
            /** Format: date-time */
            publishedAt: string | null;
            /** Format: date-time */
            updatedAt: string;
            readingMinutes: number;
        };
        PublicPostPage: {
            items: components["schemas"]["PublicPost"][];
            page: number;
            pageSize: number;
            total: number;
            totalPages: number;
        };
        RedirectRule: {
            from: string;
            to: string;
            status: number;
        };
        SitemapEntry: {
            /** @description Site-relative path */
            path: string;
            lastModified: string;
            priority: number;
        };
        PublicMedia: {
            /** @enum {string} */
            kind: "image" | "video";
            url: string;
            alt: string;
        };
        PublicCategoryRef: {
            slug: string;
            name: string;
        };
        PublicServiceSummary: {
            /**
             * @description Built-in illustration used next to this service
             * @enum {string}
             */
            scene: "remote" | "angled" | "outdoor" | "service" | "van" | "office";
            media: components["schemas"]["PublicMedia"][];
            category: components["schemas"]["PublicCategoryRef"] | null;
            slug: string;
            name: string;
            summary: string;
            description: string;
            icon: string | null;
            benefits: string[];
            isFeatured: boolean;
            /** @description Lowest current price in minor units (pence) */
            fromPriceMinor: number | null;
            currency: string;
        };
        PublicPricingTier: {
            /** @enum {string} */
            unit: "fixed" | "from" | "per_unit" | "per_hour" | "per_day" | "per_kw" | "per_room";
            tierCode: string;
            name: string;
            description: string;
            currency: string;
            amountMinor: number;
            maxAmountMinor: number | null;
            features: string[];
            isDefault: boolean;
        };
        PublicOffer: {
            /** @enum {string} */
            kind: "percent" | "fixed";
            name: string;
            /** @description percent, or minor units for fixed */
            value: number;
            validTo: string | null;
        };
        PublicAreaRef: {
            slug: string;
            name: string;
            leadTimeDays: number;
        };
        PublicFaqItem: {
            question: string;
            answer: string;
        };
        PublicServiceDetail: {
            media: components["schemas"]["PublicMedia"][];
            seo: components["schemas"]["PublicSeo"];
            pricing: components["schemas"]["PublicPricingTier"][];
            offers: components["schemas"]["PublicOffer"][];
            areas: components["schemas"]["PublicAreaRef"][];
            faqs: components["schemas"]["PublicFaqItem"][];
            slug: string;
            name: string;
            summary: string;
            description: string;
            icon: string | null;
            benefits: string[];
        };
        PublicArea: {
            id: string;
            parentId: string | null;
            kind: string;
            name: string;
            slug: string;
            postcodePrefixes: string[];
            intro: string;
            driveTime: string;
            highlights: string[];
        };
        PublicAreaService: {
            slug: string;
            name: string;
            summary: string;
            icon: string | null;
            leadTimeDays: number;
        };
        PublicAreaDetail: {
            seo: components["schemas"]["PublicSeo"];
            services: components["schemas"]["PublicAreaService"][];
            slug: string;
            name: string;
            kind: string;
            intro: string;
            postcodePrefixes: string[];
        };
        PublicTestimonial: {
            authorName: string;
            authorTitle: string;
            company: string;
            location: string;
            avatarUrl: string | null;
            quote: string;
            rating: number | null;
            isFeatured: boolean;
        };
        PublicReview: {
            id: string;
            authorName: string;
            authorLocation: string;
            rating: number;
            title: string;
            body: string;
            source: string;
            submittedAt: string;
        };
        PublicReviewPage: {
            items: components["schemas"]["PublicReview"][];
            page: number;
            pageSize: number;
            total: number;
            totalPages: number;
        };
        PublicReviewSummary: {
            /**
             * @example {
             *       "1": 0,
             *       "2": 0,
             *       "3": 0,
             *       "4": 2,
             *       "5": 10
             *     }
             */
            distribution: {
                [key: string]: number;
            };
            count: number;
            average: number | null;
        };
        PublicFaqEntry: {
            id: string;
            question: string;
            answer: string;
        };
        PublicFaqCategory: {
            items: components["schemas"]["PublicFaqEntry"][];
            slug: string;
            name: string;
        };
        PublicFaqsResponse: {
            categories: components["schemas"]["PublicFaqCategory"][];
        };
        PublicStatistic: {
            key: string;
            label: string;
            value: number | null;
            prefix: string;
            suffix: string;
            decimals: number;
        };
        RequestUploadDto: {
            /**
             * Format: uuid
             * @description PublishedForm.versionId the visitor is filling in
             */
            versionId: string;
            /** @description Key of a `file` field in that version */
            fieldKey: string;
            fileName: string;
            mime: string;
            /** @description Bytes */
            size: number;
        };
        UploadTicketResponse: {
            /** @description Put this object in the form answer once the PUT succeeds */
            path: string;
            /** @description PUT the file bytes here (Content-Type = mime). Valid for about 2 hours */
            uploadUrl: string;
            token: string;
        };
        PublishedFormResponse: {
            /** @description FormSchema (see @nxtgen/shared-types) */
            schema: {
                [key: string]: unknown;
            };
            formId: string;
            versionId: string;
            publishedAt: string;
        };
        SubmitFormDto: {
            /**
             * Format: uuid
             * @description The version the visitor saw (PublishedForm.versionId)
             */
            versionId: string;
            answers: {
                [key: string]: unknown;
            };
            /** @description Honeypot: must be empty */
            website?: string;
            /** @description Epoch ms when the form was rendered (spam time-trap) */
            startedAt?: number;
            /** @description Cloudflare Turnstile token when enabled */
            captchaToken?: string;
            /** @description utm_*, referrer, landing_path, gclid */
            attribution?: {
                [key: string]: string;
            };
            /** @description Optional discount code for the estimate */
            discountCode?: string;
        };
        SubmissionReceiptResponse: {
            reference: string;
            message: string;
            /** @description Indicative estimate (minor units) when the selected service has pricing */
            estimateMinor: number | null;
            currency: string;
        };
        PublicSlotResponse: {
            id: string;
            startsAt: string;
            endsAt: string;
            /** @description Formatted in the requested timezone, e.g. "Tue 2 Dec, 09:00" */
            localStart: string;
            timezone: string;
            remaining: number;
        };
        BookAppointmentDto: {
            /** Format: uuid */
            slotId: string;
            /** @description Service id or slug */
            service: string;
            customerName: string;
            /** Format: email */
            email?: string;
            phone?: string;
            postcode?: string;
            addressLine?: string;
            notes?: string;
            /** @description Customer's IANA timezone, e.g. Europe/London */
            timezone?: string;
            website?: string;
            startedAt?: number;
            captchaToken?: string;
            attribution?: {
                [key: string]: string;
            };
        };
        BookingReceiptResponse: {
            reference: string;
            startsAt: string;
            endsAt: string;
            localStart: string;
            timezone: string;
            /** @description Secret for self-service cancel/reschedule. Shown once, emailed to the customer */
            manageToken: string;
        };
        ManageBookingDto: {
            /** @description Token from the confirmation email */
            token: string;
            reason?: string;
        };
        PublicRescheduleDto: {
            /** @description Token from the confirmation email */
            token: string;
            reason?: string;
            /** Format: uuid */
            slotId: string;
        };
        PublicReviewDto: {
            authorName: string;
            /** Format: email */
            authorEmail?: string;
            authorLocation?: string;
            rating: number;
            title?: string;
            body: string;
            /** Format: uuid */
            serviceId?: string | null;
            /** @enum {string} */
            source?: "website" | "google" | "facebook" | "checkatrade" | "trustpilot" | "other";
            /** Format: uri */
            externalUrl?: string;
            website?: string;
            startedAt?: number;
            captchaToken?: string;
        };
        ReceivedResponse: {
            /** @enum {boolean} */
            received: true;
        };
        PublicLeadDto: {
            fullName: string;
            /** Format: email */
            email?: string;
            phone?: string;
            postcode?: string;
            message?: string;
            /**
             * @description quote_form = the website's instant quote wizard
             * @enum {string}
             */
            kind: "contact_form" | "callback" | "quote_form";
            service?: string;
            consentMarketing?: boolean;
            attribution?: {
                [key: string]: string;
            };
            website?: string;
            startedAt?: number;
            captchaToken?: string;
        };
        QuoteEstimateRange: {
            min: number;
            max: number;
            annualMin: number | null;
            annualMax: number | null;
        };
        QuoteRequestReceipt: {
            /** @description Server-calculated estimate in £ (null when the request was dropped as spam) */
            estimate: components["schemas"]["QuoteEstimateRange"] | null;
            /** @description Quotation reference, e.g. Q-2026-000123 */
            reference: string;
            title: string;
            message: string;
        };
        EstimateEmailReceipt: {
            /** @description Always true once accepted; the email itself is sent by the outbox (retried on failure). */
            sent: boolean;
        };
        UpdateAdminUserDto: {
            version: number;
            /** @enum {string} */
            role?: "viewer" | "editor" | "admin" | "super_admin";
            isActive?: boolean;
            fullName?: string;
        };
        InviteAdminDto: {
            /** Format: email */
            email: string;
            fullName: string;
            /** @enum {string} */
            role: "viewer" | "editor" | "admin" | "super_admin";
        };
        AdminNotificationDto: {
            /** @enum {string} */
            kind: "callback" | "quote_request" | "enquiry" | "lead" | "quotation" | "booking" | "booking_moved" | "booking_cancelled" | "review";
        };
        AdminNotificationsResponse: {
            items: components["schemas"]["AdminNotificationDto"][];
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
interface operations {
    AdminServices_list: {
        parameters: {
            query?: {
                dir?: "asc" | "desc";
                status?: "draft" | "active" | "inactive";
                categoryId?: string;
                featured?: boolean;
                includeDeleted?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ServicePageResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminServices_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateServiceDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ServiceResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminServices_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ServiceResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminServices_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DeleteServiceDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ServiceResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminServices_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateServiceDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ServiceResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description VERSION_CONFLICT or DUPLICATE slug */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminServices_changeStatus: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ChangeServiceStatusDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ServiceResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminServices_restore: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VersionDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ServiceResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminServices_reorder: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReorderDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPricing_tiers: {
        parameters: {
            query?: {
                includeEnded?: boolean;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PricingTierResponse"][];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPricing_createTier: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreatePricingTierDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PricingTierResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description PRICING_PERIOD_OVERLAP */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPricing_removeTier: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VersionDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPricing_updateTier: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdatePricingTierDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PricingTierResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPricing_scheduleChange: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SchedulePriceChangeDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPricing_history: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>[];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPricing_discounts: {
        parameters: {
            query?: {
                serviceId?: string;
                includeExpired?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DiscountResponse"][];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPricing_createDiscount: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateDiscountDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DiscountWithWarningsResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPricing_removeDiscount: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPricing_updateDiscount: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateDiscountDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DiscountWithWarningsResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminForms_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FormSummaryResponse"][];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminForms_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateFormDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FormResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminForms_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FormDetailResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminForms_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateFormDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FormResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminForms_addField: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateFieldDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FormFieldResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminForms_removeField: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                fieldId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminForms_updateField: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                fieldId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateFieldDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FormFieldResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminForms_reorder: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReorderDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminForms_publish: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PublishFormDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FormVersionResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description FORM_DEFINITION_INVALID with details.issues[] */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminForms_versions: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FormVersionResponse"][];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminForms_preview: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ValidatePreviewDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PreviewValidationResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminLeads_list: {
        parameters: {
            query?: {
                dir?: "asc" | "desc";
                /** @description comma-separated: new,contacted,qualified,proposal,won,lost,duplicate */
                status?: string;
                source?: "quote_form" | "contact_form" | "callback" | "booking" | "review" | "phone" | "email" | "referral" | "manual" | "other";
                /** @description admin user id or "unassigned" */
                assignedTo?: string;
                minScore?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminLeads_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateLeadDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminLeads_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LeadDetailResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminLeads_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateLeadDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LeadResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminLeads_addNote: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AddNoteDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ActivityNoteResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminQuotations_list: {
        parameters: {
            query?: {
                dir?: "asc" | "desc";
                /** @description comma-separated: new,in_review,quoted,accepted,rejected,expired */
                status?: string;
                /** @description comma-separated: website_quote,quote_form,phone,email,referral,walk_in,other */
                channel?: string;
                serviceId?: string;
                /** @description admin user id or "unassigned" */
                assignedTo?: string;
                from?: string;
                to?: string;
                /** @description Keyset pagination: when present, `page` is ignored and `nextCursor` is returned */
                cursor?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["QuotationPageResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminQuotations_exportCsv: {
        parameters: {
            query?: {
                dir?: "asc" | "desc";
                /** @description comma-separated: new,in_review,quoted,accepted,rejected,expired */
                status?: string;
                /** @description comma-separated: website_quote,quote_form,phone,email,referral,walk_in,other */
                channel?: string;
                serviceId?: string;
                /** @description admin user id or "unassigned" */
                assignedTo?: string;
                from?: string;
                to?: string;
                /** @description Keyset pagination: when present, `page` is ignored and `nextCursor` is returned */
                cursor?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/csv": string;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminQuotations_statusCounts: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminQuotations_bulkStatus: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BulkQuotationStatusDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BulkResultResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminQuotations_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["QuotationDetailResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminQuotations_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VersionDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminQuotations_attachment: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                index: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SignedUrlResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminQuotations_pdf: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminQuotations_changeStatus: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ChangeQuotationStatusDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["QuotationResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminQuotations_assign: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AssignQuotationDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["QuotationResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminQuotations_addNote: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AddNoteDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ActivityNoteResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminQuotations_setItems: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SetQuotationItemsDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["QuotationResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminQuotations_reprice: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RepriceQuotationDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["QuotationResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminBookings_list: {
        parameters: {
            query?: {
                dir?: "asc" | "desc";
                /** @description comma-separated statuses */
                status?: string;
                from?: string;
                to?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminBookings_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AppointmentResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminBookings_cancel: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AdminCancelDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminBookings_reschedule: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AdminRescheduleDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminBookings_setStatus: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AdminAppointmentStatusDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AppointmentResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminBookings_slots: {
        parameters: {
            query: {
                from: string;
                to: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SlotResponse"][];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminBookings_generate: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["GenerateSlotsDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPipeline_createQuotation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateLeadQuotationDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["QuotationDetailResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPipeline_scheduleJob: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ScheduleJobDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AppointmentResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminTestimonials_list: {
        parameters: {
            query?: {
                dir?: "asc" | "desc";
                includeDeleted?: boolean;
                categoryId?: string;
                serviceId?: string;
                parentId?: string;
                pageId?: string;
                status?: string;
                isPublished?: boolean;
                isSpam?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminTestimonials_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateTestimonialDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminTestimonials_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminTestimonials_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VersionDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminTestimonials_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateTestimonialDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminTestimonials_restore: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VersionDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminTestimonials_reorder: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReorderDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminFaqCategories_list: {
        parameters: {
            query?: {
                dir?: "asc" | "desc";
                includeDeleted?: boolean;
                categoryId?: string;
                serviceId?: string;
                parentId?: string;
                pageId?: string;
                status?: string;
                isPublished?: boolean;
                isSpam?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminFaqCategories_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateFaqCategoryDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminFaqCategories_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminFaqCategories_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VersionDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminFaqCategories_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateFaqCategoryDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminFaqCategories_restore: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VersionDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminFaqCategories_reorder: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReorderDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminFaqs_list: {
        parameters: {
            query?: {
                dir?: "asc" | "desc";
                includeDeleted?: boolean;
                categoryId?: string;
                serviceId?: string;
                parentId?: string;
                pageId?: string;
                status?: string;
                isPublished?: boolean;
                isSpam?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminFaqs_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateFaqDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminFaqs_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminFaqs_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VersionDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminFaqs_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateFaqDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminFaqs_restore: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VersionDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminFaqs_reorder: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReorderDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminStatistics_list: {
        parameters: {
            query?: {
                dir?: "asc" | "desc";
                includeDeleted?: boolean;
                categoryId?: string;
                serviceId?: string;
                parentId?: string;
                pageId?: string;
                status?: string;
                isPublished?: boolean;
                isSpam?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminStatistics_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateStatisticDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminStatistics_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminStatistics_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VersionDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminStatistics_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateStatisticDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminStatistics_restore: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VersionDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminStatistics_reorder: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReorderDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminServiceCategories_list: {
        parameters: {
            query?: {
                dir?: "asc" | "desc";
                includeDeleted?: boolean;
                categoryId?: string;
                serviceId?: string;
                parentId?: string;
                pageId?: string;
                status?: string;
                isPublished?: boolean;
                isSpam?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminServiceCategories_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateServiceCategoryDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminServiceCategories_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminServiceCategories_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VersionDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminServiceCategories_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateServiceCategoryDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminServiceCategories_restore: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VersionDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminServiceCategories_reorder: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReorderDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminServiceAreas_list: {
        parameters: {
            query?: {
                dir?: "asc" | "desc";
                includeDeleted?: boolean;
                categoryId?: string;
                serviceId?: string;
                parentId?: string;
                pageId?: string;
                status?: string;
                isPublished?: boolean;
                isSpam?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminServiceAreas_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateServiceAreaDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminServiceAreas_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminServiceAreas_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VersionDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminServiceAreas_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateServiceAreaDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminServiceAreas_restore: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VersionDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminServiceAreas_reorder: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReorderDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminReviews_list: {
        parameters: {
            query?: {
                dir?: "asc" | "desc";
                includeDeleted?: boolean;
                categoryId?: string;
                serviceId?: string;
                parentId?: string;
                pageId?: string;
                status?: string;
                isPublished?: boolean;
                isSpam?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminReviews_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateReviewDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminReviews_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminReviews_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VersionDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminReviews_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateReviewDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminReviews_restore: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VersionDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminReviews_reorder: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReorderDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    ReviewModeration_moderate: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ModerateReviewDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminRedirects_list: {
        parameters: {
            query?: {
                dir?: "asc" | "desc";
                includeDeleted?: boolean;
                categoryId?: string;
                serviceId?: string;
                parentId?: string;
                pageId?: string;
                status?: string;
                isPublished?: boolean;
                isSpam?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminRedirects_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateRedirectDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminRedirects_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminRedirects_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VersionDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminRedirects_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateRedirectDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminRedirects_restore: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VersionDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminRedirects_reorder: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReorderDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    Coverage_matrix: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    Coverage_update: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateCoverageDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPages_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PageSummaryResponse"][];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPages_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreatePageDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PageSummaryResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPages_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PageDetailResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPages_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PageVersionDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPages_saveDraft: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version: number;
                    doc: {
                        [key: string]: unknown;
                    };
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PageDetailResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPages_publish: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PublishPageDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PageSummaryResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPages_unpublish: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PageVersionDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PageSummaryResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPages_discard: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PageVersionDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PageDetailResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPages_revisions: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PageRevisionResponse"][];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPages_restore: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                revisionNo: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PageVersionDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PageDetailResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPages_rename: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RenamePageDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PageSummaryResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPages_previewLink: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PreviewLinkResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPosts_list: {
        parameters: {
            query?: {
                dir?: "asc" | "desc";
                status?: "draft" | "scheduled" | "published" | "archived";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PostPageResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPosts_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    [key: string]: unknown;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PostResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPosts_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PostResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPosts_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PostVersionDto"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPosts_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version?: number;
                    /** @description PostInput (postSchema in @nxtgen/shared-types) */
                    post?: {
                        [key: string]: unknown;
                    };
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PostResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPosts_publish: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PublishPostDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PostResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPosts_unpublish: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PostVersionDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PostResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminPosts_previewLink: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PreviewLinkResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminSite_settings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SiteSettingsResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminSite_saveSettings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version?: number;
                    data?: {
                        [key: string]: unknown;
                    };
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SiteSettingsResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminSite_menus: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MenusResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminSite_saveMenu: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                key: "header" | "topbar" | "footer";
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version?: number;
                    items?: {
                        [key: string]: unknown;
                    }[];
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MenuResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminSite_quoteEstimator: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["QuoteEstimatorResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminSite_saveQuoteEstimator: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    version?: number;
                    data?: {
                        [key: string]: unknown;
                    };
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["QuoteEstimatorResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminMedia_list: {
        parameters: {
            query?: {
                dir?: "asc" | "desc";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MediaPageResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminMedia_register: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RegisterMediaDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MediaResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminMedia_ticket: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RequestMediaUploadDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MediaTicketResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminMedia_remove: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminMedia_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateMediaDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MediaResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ editor */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    PublicCms_layout: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicLayoutResponse"];
                };
            };
        };
    };
    PublicCms_quoteEstimator: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicQuoteEstimator"];
                };
            };
        };
    };
    PublicCms_page: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                slug: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicPageResponse"];
                };
            };
        };
    };
    PublicCms_posts: {
        parameters: {
            query?: {
                category?: string;
                pageSize?: number;
                page?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicPostPage"];
                };
            };
        };
    };
    PublicCms_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                slug: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicPost"];
                };
            };
        };
    };
    PublicCms_redirects: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RedirectRule"][];
                };
            };
        };
    };
    PublicCms_sitemap: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SitemapEntry"][];
                };
            };
        };
    };
    PublicCms_previewPage: {
        parameters: {
            query?: {
                token?: string;
            };
            header?: never;
            path: {
                slug: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicPageResponse"];
                };
            };
        };
    };
    PublicCms_previewPost: {
        parameters: {
            query?: {
                token?: string;
            };
            header?: never;
            path: {
                slug: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicPost"];
                };
            };
        };
    };
    PublicContent_services: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicServiceSummary"][];
                };
            };
        };
    };
    PublicContent_service: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                slug: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicServiceDetail"];
                };
            };
        };
    };
    PublicContent_areas: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicArea"][];
                };
            };
        };
    };
    PublicContent_area: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                slug: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicAreaDetail"];
                };
            };
        };
    };
    PublicContent_testimonials: {
        parameters: {
            query?: {
                featured?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicTestimonial"][];
                };
            };
        };
    };
    PublicContent_reviews: {
        parameters: {
            query?: {
                serviceId?: string;
                pageSize?: number;
                page?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicReviewPage"];
                };
            };
        };
    };
    PublicEngagement_review: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PublicReviewDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReceivedResponse"];
                };
            };
        };
    };
    PublicContent_reviewSummary: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicReviewSummary"];
                };
            };
        };
    };
    PublicContent_faqs: {
        parameters: {
            query?: {
                q?: string;
                category?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicFaqsResponse"];
                };
            };
        };
    };
    PublicContent_statistics: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicStatistic"][];
                };
            };
        };
    };
    PublicForms_upload: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                key: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RequestUploadDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["UploadTicketResponse"];
                };
            };
        };
    };
    PublicForms_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                key: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublishedFormResponse"];
                };
            };
        };
    };
    PublicForms_submission: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                key: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SubmitFormDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SubmissionReceiptResponse"];
                };
            };
            /** @description RATE_LIMITED */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    PublicEngagement_availability: {
        parameters: {
            query: {
                /** @description Service id or slug */
                service: string;
                from: string;
                to: string;
                /** @description Visitor's IANA timezone for `localStart` labels */
                tz?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicSlotResponse"][];
                };
            };
        };
    };
    PublicEngagement_book: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BookAppointmentDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BookingReceiptResponse"];
                };
            };
        };
    };
    PublicEngagement_cancel: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                reference: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ManageBookingDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    PublicEngagement_reschedule: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                reference: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PublicRescheduleDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    PublicEngagement_lead: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PublicLeadDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReceivedResponse"];
                };
            };
        };
    };
    PublicQuoteRequests_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    [key: string]: unknown;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["QuoteRequestReceipt"];
                };
            };
            /** @description RATE_LIMITED */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    PublicQuoteRequests_sendEstimate: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    [key: string]: unknown;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EstimateEmailReceipt"];
                };
            };
            /** @description RATE_LIMITED */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    Health_health: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    Health_ready: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminSystem_me: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminSystem_metrics: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminSystem_users: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>[];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminSystem_updateUser: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateAdminUserDto"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ super_admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminSystem_invite: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["InviteAdminDto"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ super_admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminSystem_audit: {
        parameters: {
            query: {
                table?: string;
                recordId?: string;
                cursor?: string;
                limit: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Requires role ≥ admin */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminNotifications_list: {
        parameters: {
            query?: {
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AdminNotificationsResponse"];
                };
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    AdminNotifications_markSeen: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Missing or expired Supabase session */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
}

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

type S = components['schemas'];
type PublicPage = S['PublicPageResponse'];
type PublicLayout = S['PublicLayoutResponse'];
type PublicPost = S['PublicPost'];
type PublicPostPage = S['PublicPostPage'];
type SitemapEntry = S['SitemapEntry'];
type RedirectRule = S['RedirectRule'];
type PublicServiceSummary = S['PublicServiceSummary'];
type PublicServiceDetail = S['PublicServiceDetail'];
type PublicArea = S['PublicArea'];
type PublicAreaDetail = S['PublicAreaDetail'];
type PublicTestimonial = S['PublicTestimonial'];
type PublicStatistic = S['PublicStatistic'];
type PublicFaqs = S['PublicFaqsResponse'];
type SubmissionReceipt = S['SubmissionReceiptResponse'];
type BookingReceipt = S['BookingReceiptResponse'];
/** Thrown for non-2xx responses; carries the API error envelope. */
declare class NxtgenApiError extends Error {
    readonly status: number;
    readonly body: ApiErrorEnvelope | undefined;
    constructor(status: number, body: ApiErrorEnvelope | undefined);
    get code(): "VALIDATION_FAILED" | "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "VERSION_CONFLICT" | "DUPLICATE" | "SERVICE_IN_USE" | "PRICING_PERIOD_OVERLAP" | "INVALID_TRANSITION" | "FORM_VERSION_STALE" | "FORM_NOT_PUBLISHED" | "FORM_DEFINITION_INVALID" | "FIELD_KEY_LOCKED" | "SLOT_UNAVAILABLE" | "WITHIN_CUTOFF" | "SPAM_REJECTED" | "RATE_LIMITED" | "INTERNAL" | undefined;
    /** Field errors (VALIDATION_FAILED) keyed by field/answer key */
    get fieldErrors(): Record<string, string[]>;
}
interface LandingClientOptions {
    baseUrl: string;
    /** Extra fetch init merged into every request (e.g. Next.js `next: { revalidate, tags }`) */
    fetchInit?: RequestInit & {
        next?: {
            revalidate?: number | false;
            tags?: string[];
        };
    };
    fetch?: typeof fetch;
}
declare function createLandingClient(opts: LandingClientOptions): {
    /** Low-level typed client for anything not wrapped below */
    raw: Client<paths, `${string}/${string}`>;
    layout: () => Promise<{
        settings: {
            [x: string]: unknown;
        };
        menus: {
            [x: string]: {}[];
        };
        nav: {
            services: {
                slug: string;
                name: string;
                icon: string | null;
                summary: string;
            }[];
            areas: {
                slug: string;
                name: string;
            }[];
        };
    }>;
    page: (slug: string) => Promise<{
        seo: {
            title?: string | undefined;
            description?: string | undefined;
            canonical?: string | undefined;
            ogImage?: string | undefined;
            noindex?: boolean | undefined;
        };
        blocks: {
            [x: string]: unknown;
        }[];
        slug: string;
        path: string;
        title: string;
        publishedAt: string | null;
        updatedAt: string;
    }>;
    previewPage: (slug: string, token: string) => Promise<{
        seo: {
            title?: string | undefined;
            description?: string | undefined;
            canonical?: string | undefined;
            ogImage?: string | undefined;
            noindex?: boolean | undefined;
        };
        blocks: {
            [x: string]: unknown;
        }[];
        slug: string;
        path: string;
        title: string;
        publishedAt: string | null;
        updatedAt: string;
    }>;
    posts: (page?: number, pageSize?: number, category?: string) => Promise<{
        items: {
            seo: {
                title?: string | undefined;
                description?: string | undefined;
                canonical?: string | undefined;
                ogImage?: string | undefined;
                noindex?: boolean | undefined;
            };
            slug: string;
            title: string;
            excerpt: string;
            body: string;
            coverUrl: string | null;
            coverAlt: string;
            category: string;
            tags: string[];
            authorName: string;
            publishedAt: string | null;
            updatedAt: string;
            readingMinutes: number;
        }[];
        page: number;
        pageSize: number;
        total: number;
        totalPages: number;
    }>;
    post: (slug: string) => Promise<{
        seo: {
            title?: string | undefined;
            description?: string | undefined;
            canonical?: string | undefined;
            ogImage?: string | undefined;
            noindex?: boolean | undefined;
        };
        slug: string;
        title: string;
        excerpt: string;
        body: string;
        coverUrl: string | null;
        coverAlt: string;
        category: string;
        tags: string[];
        authorName: string;
        publishedAt: string | null;
        updatedAt: string;
        readingMinutes: number;
    }>;
    previewPost: (slug: string, token: string) => Promise<{
        seo: {
            title?: string | undefined;
            description?: string | undefined;
            canonical?: string | undefined;
            ogImage?: string | undefined;
            noindex?: boolean | undefined;
        };
        slug: string;
        title: string;
        excerpt: string;
        body: string;
        coverUrl: string | null;
        coverAlt: string;
        category: string;
        tags: string[];
        authorName: string;
        publishedAt: string | null;
        updatedAt: string;
        readingMinutes: number;
    }>;
    redirects: () => Promise<{
        from: string;
        to: string;
        status: number;
    }[]>;
    sitemap: () => Promise<{
        path: string;
        lastModified: string;
        priority: number;
    }[]>;
    services: () => Promise<{
        scene: "remote" | "angled" | "outdoor" | "service" | "van" | "office";
        media: {
            kind: "image" | "video";
            url: string;
            alt: string;
        }[];
        category: {
            slug: string;
            name: string;
        } | null;
        slug: string;
        name: string;
        summary: string;
        description: string;
        icon: string | null;
        benefits: string[];
        isFeatured: boolean;
        fromPriceMinor: number | null;
        currency: string;
    }[]>;
    service: (slug: string) => Promise<{
        media: {
            kind: "image" | "video";
            url: string;
            alt: string;
        }[];
        seo: {
            title?: string | undefined;
            description?: string | undefined;
            canonical?: string | undefined;
            ogImage?: string | undefined;
            noindex?: boolean | undefined;
        };
        pricing: {
            unit: "fixed" | "from" | "per_unit" | "per_hour" | "per_day" | "per_kw" | "per_room";
            tierCode: string;
            name: string;
            description: string;
            currency: string;
            amountMinor: number;
            maxAmountMinor: number | null;
            features: string[];
            isDefault: boolean;
        }[];
        offers: {
            kind: "percent" | "fixed";
            name: string;
            value: number;
            validTo: string | null;
        }[];
        areas: {
            slug: string;
            name: string;
            leadTimeDays: number;
        }[];
        faqs: {
            question: string;
            answer: string;
        }[];
        slug: string;
        name: string;
        summary: string;
        description: string;
        icon: string | null;
        benefits: string[];
    }>;
    areas: () => Promise<{
        id: string;
        parentId: string | null;
        kind: string;
        name: string;
        slug: string;
        postcodePrefixes: string[];
        intro: string;
        driveTime: string;
        highlights: string[];
    }[]>;
    area: (slug: string) => Promise<{
        seo: {
            title?: string | undefined;
            description?: string | undefined;
            canonical?: string | undefined;
            ogImage?: string | undefined;
            noindex?: boolean | undefined;
        };
        services: {
            slug: string;
            name: string;
            summary: string;
            icon: string | null;
            leadTimeDays: number;
        }[];
        slug: string;
        name: string;
        kind: string;
        intro: string;
        postcodePrefixes: string[];
    }>;
    testimonials: (featured?: boolean) => Promise<{
        authorName: string;
        authorTitle: string;
        company: string;
        location: string;
        avatarUrl: string | null;
        quote: string;
        rating: number | null;
        isFeatured: boolean;
    }[]>;
    reviews: (page?: number, pageSize?: number) => Promise<{
        items: {
            id: string;
            authorName: string;
            authorLocation: string;
            rating: number;
            title: string;
            body: string;
            source: string;
            submittedAt: string;
        }[];
        page: number;
        pageSize: number;
        total: number;
        totalPages: number;
    }>;
    reviewSummary: () => Promise<{
        distribution: {
            [x: string]: number;
        };
        count: number;
        average: number | null;
    }>;
    faqs: (q?: string, category?: string) => Promise<{
        categories: {
            items: {
                id: string;
                question: string;
                answer: string;
            }[];
            slug: string;
            name: string;
        }[];
    }>;
    statistics: () => Promise<{
        key: string;
        label: string;
        value: number | null;
        prefix: string;
        suffix: string;
        decimals: number;
    }[]>;
    /** Online quote estimator: labels, £ price ranges and cooling-load rules (QuoteEstimator) */
    /** Website instant quote → quotation (validated + priced on the server). Throws NxtgenApiError with field errors. */
    submitQuoteRequest: (body: Record<string, unknown>) => Promise<{
        estimate: {
            min: number;
            max: number;
            annualMin: number | null;
            annualMax: number | null;
        } | null;
        reference: string;
        title: string;
        message: string;
    }>;
    /** "Email me my estimate": server re-prices the answers and emails the visitor a fixed template. */
    emailEstimate: (body: Record<string, unknown>) => Promise<{
        sent: boolean;
    }>;
    quoteEstimator: () => Promise<{
        currency: "GBP";
        pricesIncludeVat: boolean;
        roundTo: number;
        minimumInstallPrice: number;
        cooling: {
            wattsPerCubicMetre: number;
            wattsPerPerson: number;
            occupantsIncluded: number;
            safetyMargin: number;
            insulation: {
                good: {
                    multiplier: number;
                    hint: string;
                    label: string;
                };
                average: {
                    multiplier: number;
                    hint: string;
                    label: string;
                };
                poor: {
                    multiplier: number;
                    hint: string;
                    label: string;
                };
            };
            sunExposure: {
                low: {
                    multiplier: number;
                    hint: string;
                    label: string;
                };
                medium: {
                    multiplier: number;
                    hint: string;
                    label: string;
                };
                high: {
                    multiplier: number;
                    hint: string;
                    label: string;
                };
            };
        };
        roomTypes: {
            office: {
                label: string;
                loadMultiplier: number;
            };
            commercial: {
                label: string;
                loadMultiplier: number;
            };
            bedroom: {
                label: string;
                loadMultiplier: number;
            };
            living: {
                label: string;
                loadMultiplier: number;
            };
            kitchen: {
                label: string;
                loadMultiplier: number;
            };
            loft: {
                label: string;
                loadMultiplier: number;
            };
            conservatory: {
                label: string;
                loadMultiplier: number;
            };
            gardenRoom: {
                label: string;
                loadMultiplier: number;
            };
            openPlan: {
                label: string;
                loadMultiplier: number;
            };
            serverRoom: {
                label: string;
                loadMultiplier: number;
            };
        };
        unitTypes: {
            wallSplit: {
                description: string;
                maxIndoorUnitsPerSystem: number;
                systemBase: [number, number];
                perIndoorUnit: Partial<Record<"10" | "2" | "5" | "2.5" | "3.5" | "7.1", [number, number]>>;
                label: string;
            };
            multiSplit: {
                description: string;
                maxIndoorUnitsPerSystem: number;
                systemBase: [number, number];
                perIndoorUnit: Partial<Record<"10" | "2" | "5" | "2.5" | "3.5" | "7.1", [number, number]>>;
                label: string;
            };
            ducted: {
                description: string;
                maxIndoorUnitsPerSystem: number;
                systemBase: [number, number];
                perIndoorUnit: Partial<Record<"10" | "2" | "5" | "2.5" | "3.5" | "7.1", [number, number]>>;
                label: string;
            };
            cassette: {
                description: string;
                maxIndoorUnitsPerSystem: number;
                systemBase: [number, number];
                perIndoorUnit: Partial<Record<"10" | "2" | "5" | "2.5" | "3.5" | "7.1", [number, number]>>;
                label: string;
            };
        };
        installType: {
            new: {
                perSystem: [number, number];
                multiplier: number;
                hint: string;
                label: string;
            };
            replacement: {
                perSystem: [number, number];
                multiplier: number;
                hint: string;
                label: string;
            };
        };
        pipework: {
            upTo5: {
                perSystem: [number, number];
                label: string;
            };
            '6to15': {
                perSystem: [number, number];
                label: string;
            };
            '16to25': {
                perSystem: [number, number];
                label: string;
            };
            over25: {
                perSystem: [number, number];
                label: string;
            };
            unsure: {
                perSystem: [number, number];
                label: string;
            };
        };
        outdoorMounting: {
            wallLow: {
                perSystem: [number, number];
                label: string;
            };
            wallHigh: {
                perSystem: [number, number];
                label: string;
            };
            ground: {
                perSystem: [number, number];
                label: string;
            };
            roof: {
                perSystem: [number, number];
                label: string;
            };
        };
        floorLevel: {
            ground: {
                perJob: [number, number];
                label: string;
            };
            first: {
                perJob: [number, number];
                label: string;
            };
            second: {
                perJob: [number, number];
                label: string;
            };
            fourth: {
                perJob: [number, number];
                label: string;
            };
        };
        electrics: {
            existing: {
                perSystem: [number, number];
                label: string;
            };
            newCircuit: {
                perSystem: [number, number];
                label: string;
            };
            unsure: {
                perSystem: [number, number];
                label: string;
            };
        };
        propertyMultiplier: {
            domestic: number;
            commercial: number;
        };
        addOns: {
            wifi: {
                label: string;
                hint: string;
                unit: "perIndoorUnit" | "perSystem" | "perJob" | "annual";
                price: [number, number];
            };
            condensatePump: {
                label: string;
                hint: string;
                unit: "perIndoorUnit" | "perSystem" | "perJob" | "annual";
                price: [number, number];
            };
            extendedWarranty: {
                label: string;
                hint: string;
                unit: "perIndoorUnit" | "perSystem" | "perJob" | "annual";
                price: [number, number];
            };
            maintenancePlan: {
                label: string;
                hint: string;
                unit: "perIndoorUnit" | "perSystem" | "perJob" | "annual";
                price: [number, number];
            };
        };
        form: {
            steps: {
                property: {
                    title: string;
                    heading: string;
                    intro: string;
                };
                rooms: {
                    title: string;
                    heading: string;
                    intro: string;
                };
                options: {
                    title: string;
                    heading: string;
                    intro: string;
                };
                details: {
                    title: string;
                    heading: string;
                    intro: string;
                };
            };
            buildingTypes: {
                domestic: {
                    value: string;
                    label: string;
                    icon: "phone" | "quote" | "mail" | "check" | "checkCircle" | "arrowRight" | "snowflake" | "wrench" | "gauge" | "shield" | "star" | "clock" | "mapPin" | "home" | "building" | "thermometer" | "sun" | "users" | "calendar" | "award" | "leaf" | "wind" | "pound" | "info" | "sparkles" | "ruler" | "server" | "engineer" | "trophy" | "globe" | "card" | "briefcase" | "chat";
                }[];
                commercial: {
                    value: string;
                    label: string;
                    icon: "phone" | "quote" | "mail" | "check" | "checkCircle" | "arrowRight" | "snowflake" | "wrench" | "gauge" | "shield" | "star" | "clock" | "mapPin" | "home" | "building" | "thermometer" | "sun" | "users" | "calendar" | "award" | "leaf" | "wind" | "pound" | "info" | "sparkles" | "ruler" | "server" | "engineer" | "trophy" | "globe" | "card" | "briefcase" | "chat";
                }[];
            };
            propertySizes: {
                domestic: {
                    value: string;
                    label: string;
                }[];
                commercial: {
                    value: string;
                    label: string;
                }[];
            };
            maxRooms: number;
            maxRoomLengthM: number;
            contact: {
                lastName: "optional" | "hidden" | "required";
                email: "optional" | "hidden" | "required";
                phone: "optional" | "hidden" | "required";
                postcode: "optional" | "hidden" | "required";
                callbackTime: "optional" | "hidden" | "required";
                notes: "optional" | "hidden";
            };
            callbackTimes: {
                value: string;
                label: string;
                hint: string;
            }[];
            promises: string[];
            consentText: string;
            successTitle: string;
            successMessage: string;
        };
        routing: {
            mode: "unassigned" | "person" | "round_robin";
            personId: string | null;
        };
    }>;
    form: (key: string) => Promise<{
        schema: {
            [x: string]: unknown;
        };
        formId: string;
        versionId: string;
        publishedAt: string;
    }>;
    /** Validate client-side first with `validateSubmission(form.schema, answers)` for instant feedback. */
    submitForm: (key: string, body: {
        versionId: string;
        answers: Answers;
        startedAt?: number;
        website?: string;
        captchaToken?: string;
        attribution?: Record<string, string>;
    }) => Promise<{
        reference: string;
        message: string;
        estimateMinor: number | null;
        currency: string;
    }>;
    /**
     * Uploads one file for a `file` field and returns the FileAnswer to put in `answers[fieldKey]` (as an array).
     * Flow: ask the API for a signed URL (checks type/size against the published field) → PUT bytes to storage.
     */
    uploadFile: (key: string, input: {
        versionId: string;
        fieldKey: string;
        file: File | Blob;
        fileName: string;
    }) => Promise<{
        path: string;
        name: string;
        size: number;
        mime: string;
    }>;
    availability: (query: {
        service: string;
        from: string;
        to: string;
        tz?: string;
    }) => Promise<{
        id: string;
        startsAt: string;
        endsAt: string;
        localStart: string;
        timezone: string;
        remaining: number;
    }[]>;
    book: (body: S["BookAppointmentDto"]) => Promise<{
        reference: string;
        startsAt: string;
        endsAt: string;
        localStart: string;
        timezone: string;
        manageToken: string;
    }>;
    cancelBooking: (reference: string, body: S["ManageBookingDto"]) => Promise<undefined>;
    submitReview: (body: S["PublicReviewDto"]) => Promise<{
        received: true;
    }>;
    submitLead: (body: S["PublicLeadDto"]) => Promise<{
        received: true;
    }>;
};
type LandingClient = ReturnType<typeof createLandingClient>;

export { DEFAULT_SITE_CONTENT, NxtgenApiError, UNIT_SIZES_KW, buildQuoteRequestSchema, calculateEstimate, contactNeedsEither, createLandingClient, formatGBP, formatMoney, formatRange, fromMetres, parsePageForRender, phoneHref, quoteEstimatorSchema, readingMinutes, roomLoadWatts, sizeUnits, splitEmphasis, stripEmphasis, toMetres, validateSubmission, visibleFieldKeys, withContentDefaults };
export type { Answers, ApiErrorEnvelope, Block, BlockMedia, BlockType, BookingReceipt, Cta, Estimate, EstimateInput, FieldDefinition, FieldMode, FormSchema, LandingClient, LandingClientOptions, LengthUnit, MenuItem, PageDocument, PriceRange, PublicArea, PublicAreaDetail, PublicFaqs, PublicLayout, PublicPage, PublicPost, PublicPostPage, PublicServiceDetail, PublicServiceSummary, PublicStatistic, PublicTestimonial, PublishedForm, QuoteEstimator, QuoteForm, QuoteRequest, Range, RedirectRule, Seo, SiteContent, SiteSettings, SitemapEntry, SubmissionReceipt, components, paths };
