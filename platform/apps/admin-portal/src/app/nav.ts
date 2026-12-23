/** Navigation: one list drives the sidebar and the ⌘K command palette. */
import {
  BarChart3,
  Calculator,
  Camera,
  CalendarCheck,
  FileStack,
  FileText,
  FormInput,
  HelpCircle,
  Image,
  LayoutDashboard,
  ListTree,
  MapPin,
  MessageSquareQuote,
  Newspaper,
  ScrollText,
  TrendingUp,
  Settings2,
  Signpost,
  Star,
  UserRound,
  Users,
  Wrench,
} from 'lucide-react';
import type { AdminRole } from '@nxtgen/shared-types';
import { CMS_ENABLED } from './features';

export interface NavItem {
  to: string;
  label: string;
  icon: React.ElementType;
  /** Minimum role to see the item (default: viewer, so workers only see what is opened to them) */
  role?: AdminRole;
  /** Extra words the command palette matches on */
  keywords?: string;
  /** Part of the archived website CMS (see app/features.ts) */
  cms?: boolean;
}

const ALL_NAV: { section: string; items: NavItem[] }[] = [
  { section: 'Overview', items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard, keywords: 'home overview' }] },
  {
    section: 'Sales',
    items: [
      { to: '/quotations', label: 'Quotations', icon: FileText, keywords: 'quotes requests review', role: 'admin' },
      { to: '/leads', label: 'Leads', icon: UserRound, keywords: 'enquiries contacts callbacks', role: 'admin' },
      {
        to: '/visits',
        label: 'Visits',
        icon: CalendarCheck,
        keywords: 'site visits surveys schedule calendar jobs my visits',
        role: 'worker',
      },
      {
        to: '/sales-report',
        label: 'Sales report',
        icon: TrendingUp,
        keywords: 'won lost conversion revenue channels google maps areas postcode results',
        role: 'admin',
      },
    ],
  },
  {
    section: 'Website',
    items: [
      { to: '/pages', label: 'Pages', icon: FileStack, keywords: 'home landing blocks content cms', cms: true },
      { to: '/posts', label: 'Blog', icon: Newspaper, keywords: 'posts articles news', cms: true },
      {
        to: '/our-work',
        label: 'Our work',
        icon: Camera,
        keywords: 'portfolio projects gallery photos installations jobs showcase',
        role: 'editor',
      },
      { to: '/media', label: 'Media library', icon: Image, keywords: 'images uploads photos', cms: true },
      {
        to: '/menus',
        label: 'Menus',
        icon: ListTree,
        keywords: 'navigation header footer links',
        role: 'admin',
        cms: true,
      },
      {
        to: '/settings',
        label: 'Site settings',
        icon: Settings2,
        keywords: 'phone email address hours social seo announcement footer copy quote page',
        role: 'admin',
      },
      { to: '/redirects', label: 'Redirects', icon: Signpost, keywords: 'seo urls 301', role: 'admin', cms: true },
    ],
  },
  {
    section: 'Catalogue',
    items: [
      { to: '/services', label: 'Services & pricing', icon: Wrench, keywords: 'prices tiers discounts' },
      {
        to: '/quote-estimator',
        label: 'Quote estimator',
        icon: Calculator,
        keywords: 'website quote wizard prices questions calculator form',
        role: 'admin',
      },
      { to: '/areas', label: 'Service areas', icon: MapPin, keywords: 'locations towns coverage' },
      {
        to: '/forms',
        label: 'Form designer',
        icon: FormInput,
        keywords: 'quotation form fields website',
        role: 'admin',
      },
    ],
  },
  {
    section: 'Social proof',
    items: [
      { to: '/reviews', label: 'Reviews', icon: Star, keywords: 'ratings moderation google' },
      { to: '/testimonials', label: 'Testimonials', icon: MessageSquareQuote },
      { to: '/faqs', label: 'FAQs', icon: HelpCircle, keywords: 'questions answers' },
      { to: '/statistics', label: 'Statistics', icon: BarChart3, keywords: 'numbers stats figures' },
    ],
  },
  {
    section: 'Admin',
    items: [
      { to: '/users', label: 'Team & roles', icon: Users, role: 'viewer', keywords: 'users invite permissions' },
      { to: '/audit', label: 'Audit log', icon: ScrollText, role: 'admin', keywords: 'history changes activity' },
    ],
  },
];

/** Navigation with archived features removed. */
export const NAV = ALL_NAV.map((g) => ({ ...g, items: g.items.filter((i) => CMS_ENABLED || !i.cms) })).filter(
  (g) => g.items.length > 0,
);
