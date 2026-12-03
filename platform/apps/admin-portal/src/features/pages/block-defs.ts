/**
 * Editor definitions for every website block. Validation comes from the shared Zod schemas
 * (blockSchema in @nxtgen/shared-types); this file only describes how each block is edited.
 * Adding a block type to the schema without a definition here fails the typecheck (Record<BlockType,…>).
 */
import {
  BadgeCheck,
  BarChart3,
  Building2,
  Camera,
  Contact,
  FileText,
  HelpCircle,
  LayoutPanelLeft,
  ListChecks,
  MapPinned,
  Megaphone,
  Newspaper,
  PanelTop,
  Rocket,
  Sparkles,
  Star,
  Users,
  Workflow,
  Wrench,
} from 'lucide-react';
import {
  BACKGROUNDS,
  BUTTON_VARIANTS,
  ICON_NAMES,
  SCENE_NAMES,
  type Block,
  type BlockType,
} from '@nxtgen/shared-types';

export type Field =
  | {
      kind: 'text';
      key: string;
      label: string;
      max: number;
      hint?: string;
      placeholder?: string;
      emphasis?: boolean;
      tokens?: string;
    }
  | { kind: 'textarea'; key: string; label: string; max: number; hint?: string; rows?: number }
  | { kind: 'rich'; key: string; label: string; hint?: string }
  | { kind: 'bool'; key: string; label: string; hint?: string }
  | {
      kind: 'select';
      key: string;
      label: string;
      options: readonly { value: string; label: string }[];
      hint?: string;
      optional?: boolean;
    }
  | { kind: 'number'; key: string; label: string; min: number; max: number; hint?: string }
  | { kind: 'ctas'; key: string; label: string; min: number; max: number }
  | { kind: 'media'; key: string; label: string; optional?: boolean; hint?: string }
  | {
      kind: 'list';
      key: string;
      label: string;
      itemLabel: string;
      min: number;
      max: number;
      fields: Field[];
      create: () => Record<string, unknown>;
      summary: (item: Record<string, unknown>) => string;
    }
  | { kind: 'strings'; key: string; label: string; itemLabel: string; max: number; maxLength: number; hint?: string };

export interface BlockDef {
  label: string;
  description: string;
  icon: React.ElementType;
  group: 'Heroes' | 'Content' | 'Live data' | 'Calls to action';
  fields: Field[];
  /** Fields for a new block (id/hidden added by the editor) */
  create: () => Record<string, unknown>;
  /** One-line summary shown in the block list */
  summary?: (b: Block) => string;
}

const words = (s: string) =>
  s
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (c) => c.toUpperCase())
    .trim();
export const ICON_OPTIONS = ICON_NAMES.map((v) => ({ value: v, label: words(v) }));
export const SCENE_OPTIONS = SCENE_NAMES.map((v) => ({ value: v, label: words(v) }));
const BACKGROUND_OPTIONS = BACKGROUNDS.map((v) => ({ value: v, label: words(v) }));
export const BUTTON_OPTIONS = BUTTON_VARIANTS.map((v) => ({ value: v, label: words(v) }));

const title = (label = 'Title', hint?: string): Field => ({
  kind: 'text',
  key: 'title',
  label,
  max: 160,
  emphasis: true,
  hint: hint ?? 'Wrap words in *asterisks* to highlight them in red.',
});
const intro: Field = { kind: 'textarea', key: 'intro', label: 'Intro', max: 300, rows: 2 };
const ctas = (min: number, max: number): Field => ({ kind: 'ctas', key: 'ctas', label: 'Buttons', min, max });
const iconItems = (itemLabel: string, max: number): Field => ({
  kind: 'list',
  key: 'items',
  label: `${itemLabel}s`,
  itemLabel,
  min: 1,
  max,
  fields: [
    { kind: 'select', key: 'icon', label: 'Icon', options: ICON_OPTIONS },
    { kind: 'text', key: 'title', label: 'Title', max: 80 },
    { kind: 'textarea', key: 'text', label: 'Text', max: 300, rows: 2 },
  ],
  create: () => ({ icon: 'check', title: '', text: '' }),
  summary: (i) => String(i.title || 'Untitled'),
});
const plain = (html: string) =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const t = (b: Block) => ('title' in b && typeof b.title === 'string' ? b.title.replace(/\*/g, '') : '');

export const BLOCKS: Record<BlockType, BlockDef> = {
  hero: {
    label: 'Home hero',
    description: 'Big opening banner with headline, buttons and rating.',
    icon: Rocket,
    group: 'Heroes',
    fields: [
      { kind: 'text', key: 'eyebrow', label: 'Eyebrow', max: 160, hint: 'Small line above the headline.' },
      title('Headline'),
      ctas(0, 3),
      { kind: 'text', key: 'trustLine', label: 'Trust line', max: 80, hint: 'Short reassurance under the buttons.' },
      { kind: 'bool', key: 'showRating', label: 'Show review rating', hint: 'Uses the rating from Site settings.' },
    ],
    create: () => ({
      eyebrow: '',
      title: '',
      ctas: [{ label: 'Get a quote', href: '/get-a-quote', variant: 'primary' }],
      showRating: true,
      trustLine: '',
    }),
  },
  page_hero: {
    label: 'Page hero',
    description: 'Title, intro and picture at the top of an inner page.',
    icon: PanelTop,
    group: 'Heroes',
    fields: [
      title(),
      { kind: 'rich', key: 'body', label: 'Intro text' },
      { kind: 'media', key: 'media', label: 'Picture', optional: true },
      {
        kind: 'select',
        key: 'tone',
        label: 'Background',
        options: [
          { value: 'light', label: 'Light' },
          { value: 'ice', label: 'Ice blue' },
        ],
      },
      { kind: 'bool', key: 'showActions', label: 'Show “Get a quote” and “Speak to our experts” buttons' },
      { kind: 'bool', key: 'showServiceChips', label: 'Show quick links to each service' },
    ],
    create: () => ({ title: '', body: '', tone: 'light', showActions: true, showServiceChips: false }),
  },
  split: {
    label: 'Text and picture',
    description: 'Text beside an illustration or photo.',
    icon: LayoutPanelLeft,
    group: 'Content',
    fields: [
      title(),
      { kind: 'rich', key: 'body', label: 'Text' },
      { kind: 'media', key: 'media', label: 'Picture' },
      { kind: 'bool', key: 'reverse', label: 'Picture on the left' },
      { kind: 'select', key: 'background', label: 'Background', options: BACKGROUND_OPTIONS },
      { kind: 'bool', key: 'showActions', label: 'Show quote and call buttons' },
      { kind: 'bool', key: 'showAccreditations', label: 'Show accreditation badges' },
    ],
    create: () => ({
      title: '',
      body: '',
      media: { kind: 'scene', name: 'angled' },
      reverse: false,
      background: 'white',
      showActions: true,
      showAccreditations: false,
    }),
    summary: (b) => (b.type === 'split' ? plain(b.body).slice(0, 80) : ''),
  },
  quick_quiz: {
    label: 'Quick size picker',
    description: 'Small / medium / large shortcuts into the quote wizard.',
    icon: ListChecks,
    group: 'Calls to action',
    fields: [
      { kind: 'strings', key: 'badges', label: 'Badges', itemLabel: 'Badge', max: 4, maxLength: 40 },
      title(),
      intro,
      {
        kind: 'list',
        key: 'options',
        label: 'Options',
        itemLabel: 'Option',
        min: 1,
        max: 3,
        fields: [
          {
            kind: 'select',
            key: 'size',
            label: 'Opens the quote for',
            options: [
              { value: 'small', label: 'Small' },
              { value: 'medium', label: 'Medium' },
              { value: 'large', label: 'Large' },
            ],
          },
          { kind: 'text', key: 'label', label: 'Label', max: 40 },
          { kind: 'text', key: 'detail', label: 'Detail', max: 80 },
          { kind: 'select', key: 'icon', label: 'Icon', options: ICON_OPTIONS },
        ],
        create: () => ({ size: 'small', label: '', detail: '', icon: 'home' }),
        summary: (i) => String(i.label || i.size),
      },
    ],
    create: () => ({
      badges: [],
      title: '',
      intro: '',
      options: [{ size: 'small', label: 'One room', detail: '', icon: 'home' }],
    }),
  },
  features: {
    label: 'Features grid',
    description: 'Icons with short titles and text.',
    icon: Sparkles,
    group: 'Content',
    fields: [title(), iconItems('Feature', 12)],
    create: () => ({ title: '', items: [{ icon: 'check', title: '', text: '' }] }),
    summary: (b) => (b.type === 'features' ? `${b.items.length} features` : ''),
  },
  process: {
    label: 'Process steps',
    description: 'Numbered steps, e.g. survey → install → aftercare.',
    icon: Workflow,
    group: 'Content',
    fields: [title(), intro, iconItems('Step', 8)],
    create: () => ({ title: '', intro: '', items: [{ icon: 'calendar', title: '', text: '' }] }),
    summary: (b) => (b.type === 'process' ? `${b.items.length} steps` : ''),
  },
  stats: {
    label: 'Statistics',
    description: 'Key numbers. Figures come from Social proof → Statistics.',
    icon: BarChart3,
    group: 'Live data',
    fields: [],
    create: () => ({}),
    summary: () => 'Figures from Statistics',
  },
  services: {
    label: 'Services grid',
    description: 'Cards for your services (from Services & pricing).',
    icon: Wrench,
    group: 'Live data',
    fields: [title(), intro, { kind: 'bool', key: 'featuredOnly', label: 'Featured services only' }],
    create: () => ({ title: 'Our *services*', intro: '', featuredOnly: false }),
  },
  service_details: {
    label: 'Service details',
    description: 'Every active service as a full section with benefits and “from” price.',
    icon: Building2,
    group: 'Live data',
    fields: [],
    create: () => ({}),
    summary: () => 'All active services',
  },
  reviews: {
    label: 'Reviews',
    description: 'Customer reviews slider (from Social proof → Reviews).',
    icon: Star,
    group: 'Live data',
    fields: [
      title(),
      {
        kind: 'textarea',
        key: 'intro',
        label: 'Intro',
        max: 300,
        rows: 2,
        hint: '{rating}, {count} and {source} are filled in from Site settings.',
      },
    ],
    create: () => ({ title: 'What our *customers* say', intro: 'Rated {rating}/5 from {count} reviews on {source}.' }),
  },
  faq: {
    label: 'FAQs',
    description: 'Questions and answers (from Social proof → FAQs).',
    icon: HelpCircle,
    group: 'Live data',
    fields: [
      title(),
      intro,
      {
        kind: 'text',
        key: 'category',
        label: 'Only this category',
        max: 80,
        hint: 'FAQ category slug. Leave empty to show all published FAQs.',
      },
    ],
    create: () => ({ title: 'Frequently asked *questions*', intro: '' }),
  },
  brands: {
    label: 'Brands',
    description: 'Manufacturer names you install.',
    icon: BadgeCheck,
    group: 'Content',
    fields: [title(), { kind: 'strings', key: 'items', label: 'Brands', itemLabel: 'Brand', max: 20, maxLength: 40 }],
    create: () => ({ title: 'Brands we *install*', items: ['Daikin', 'Mitsubishi Electric'] }),
    summary: (b) => (b.type === 'brands' ? b.items.join(', ') : ''),
  },
  team: {
    label: 'Team',
    description: 'People with name, role and photo.',
    icon: Users,
    group: 'Content',
    fields: [
      title(),
      {
        kind: 'list',
        key: 'members',
        label: 'Team members',
        itemLabel: 'Person',
        min: 1,
        max: 24,
        fields: [
          { kind: 'text', key: 'name', label: 'Name', max: 80 },
          { kind: 'text', key: 'role', label: 'Role', max: 80 },
          { kind: 'media', key: 'photo', label: 'Photo', optional: true },
        ],
        create: () => ({ name: '', role: '' }),
        summary: (i) => [i.name, i.role].filter(Boolean).join(' · ') || 'New person',
      },
    ],
    create: () => ({ title: 'Meet the *team*', members: [{ name: '', role: '' }] }),
    summary: (b) => (b.type === 'team' ? `${b.members.length} people` : ''),
  },
  cta: {
    label: 'Call to action',
    description: 'Strong banner with one or two buttons.',
    icon: Megaphone,
    group: 'Calls to action',
    fields: [title(), { kind: 'textarea', key: 'text', label: 'Text', max: 300, rows: 2 }, ctas(1, 2)],
    create: () => ({ title: '', text: '', ctas: [{ label: 'Get a quote', href: '/get-a-quote', variant: 'primary' }] }),
  },
  rich_text: {
    label: 'Text',
    description: 'Free text with headings, lists and links.',
    icon: FileText,
    group: 'Content',
    fields: [
      { ...title('Title (optional)'), hint: 'Optional. Wrap words in *asterisks* to highlight them in red.' } as Field,
      { kind: 'rich', key: 'body', label: 'Text' },
    ],
    create: () => ({ title: '', body: '' }),
    summary: (b) => (b.type === 'rich_text' ? plain(b.body).slice(0, 80) : ''),
  },
  areas: {
    label: 'Areas covered',
    description: 'Towns you cover (from Service areas), with the map.',
    icon: MapPinned,
    group: 'Live data',
    fields: [title(), intro, { kind: 'bool', key: 'showMap', label: 'Show the coverage map' }],
    create: () => ({ title: 'Areas we *cover*', intro: '', showMap: true }),
  },
  contact: {
    label: 'Contact',
    description: 'Contact details, opening hours and the enquiry form.',
    icon: Contact,
    group: 'Calls to action',
    fields: [
      title(),
      intro,
      { kind: 'bool', key: 'showForm', label: 'Show the enquiry form' },
      { kind: 'bool', key: 'showHours', label: 'Show opening hours' },
    ],
    create: () => ({ title: 'Get in *touch*', intro: '', showForm: true, showHours: true }),
  },
  posts: {
    label: 'Latest articles',
    description: 'The newest blog posts.',
    icon: Newspaper,
    group: 'Live data',
    fields: [title(), intro, { kind: 'number', key: 'limit', label: 'How many', min: 1, max: 24 }],
    create: () => ({ title: 'Latest *advice*', intro: '', limit: 3 }),
  },
  projects: {
    label: 'Our work',
    description: 'Photos of completed jobs (from Website → Our work).',
    icon: Camera,
    group: 'Live data',
    fields: [
      title(),
      intro,
      { kind: 'number', key: 'limit', label: 'How many', min: 1, max: 48 },
      { kind: 'bool', key: 'featuredOnly', label: 'Featured projects only' },
      { kind: 'bool', key: 'showFilters', label: 'Show category filters' },
      { kind: 'bool', key: 'showLink', label: 'Show a “See all our work” button' },
    ],
    create: () => ({
      title: 'Recent *installations*',
      intro: '',
      limit: 6,
      featuredOnly: true,
      showFilters: false,
      showLink: true,
    }),
  },
};

export const BLOCK_GROUPS = ['Heroes', 'Content', 'Live data', 'Calls to action'] as const;

export const blockTitle = (b: Block) => t(b) || BLOCKS[b.type].label;
export const blockSummary = (b: Block) => BLOCKS[b.type].summary?.(b) ?? '';

export function newBlock(type: BlockType): Block {
  const id = `${type.replace(/_/g, '-')}-${Math.random().toString(36).slice(2, 8)}`;
  return { id, hidden: false, type, ...BLOCKS[type].create() } as Block;
}
