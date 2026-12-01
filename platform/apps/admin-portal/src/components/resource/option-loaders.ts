import type { Page } from '@nxtgen/shared-types';
import { type Row, raw } from './ResourcePage';

// ---------------------------------------------------------------- option loaders
const loader = (path: string, label: (r: Row) => string) => async () => {
  const r = (await raw('GET', path, undefined, { pageSize: 100 })) as Page<Row> | Row[];
  return (Array.isArray(r) ? r : r.items).map((x) => ({ value: String(x.id), label: label(x) }));
};

export const services = loader('/admin/v1/services', (r) => r.name);

export const faqCategories = loader('/admin/v1/faq-categories', (r) => r.name);

export const areas = loader('/admin/v1/service-areas', (r) => `${r.name} (${r.kind})`);

export const team = loader('/admin/v1/users', (r) => r.fullName);
