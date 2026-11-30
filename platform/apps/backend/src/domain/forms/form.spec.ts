import { assertVersionAcceptable, buildFormVersion, type FormField, type QuotationForm } from './form';
import { DomainError } from '../shared/domain-error';
import { d, NOW, expectDomain } from '../shared/testing';

describe('forms (BUSINESS-RULES #4, #5)', () => {
  const form: QuotationForm = {
    id: 'f',
    key: 'quote',
    name: 'Quote',
    description: '',
    successMessage: 'Thanks',
    currentVersionId: null,
    isActive: true,
    createdAt: NOW,
    updatedAt: NOW,
    version: 1,
  };
  const field = (o: Partial<FormField>): FormField => ({
    id: o.key!,
    formId: 'f',
    key: 'x',
    label: 'X',
    type: 'text',
    placeholder: '',
    helpText: '',
    options: [],
    validation: {},
    conditions: null,
    mapsTo: null,
    width: 'full',
    sortOrder: 0,
    isPublished: true,
    version: 1,
    ...o,
  });
  const fields = [
    field({ key: 'name', mapsTo: 'customer_name', sortOrder: 1 }),
    field({ key: 'email', type: 'email', mapsTo: 'email', sortOrder: 2 }),
    field({ key: 'draft_only', isPublished: false, sortOrder: 3 }),
  ];

  it('publishes only published fields, increments the version, and refuses no-op republishes', () => {
    const v1 = buildFormVersion(form, fields, null);
    expect(v1.versionNo).toBe(1);
    expect(v1.schema.fields.map((f) => f.key)).toEqual(['name', 'email']);
    expectDomain(() => buildFormVersion(form, fields, { versionNo: 1, schema: v1.schema }), 'FORM_DEFINITION_INVALID');
    const v2 = buildFormVersion(form, [...fields, field({ key: 'phone', type: 'phone', sortOrder: 4 })], {
      versionNo: 1,
      schema: v1.schema,
    });
    expect(v2.versionNo).toBe(2);
  });

  it('rejects invalid definitions with every issue listed', () => {
    try {
      buildFormVersion(form, [field({ key: 'a', type: 'select' })], null);
      throw new Error('should fail');
    } catch (e) {
      expect((e as DomainError).code).toBe('FORM_DEFINITION_INVALID');
      expect(((e as DomainError).details!.issues as unknown[]).length).toBeGreaterThanOrEqual(3);
    }
  });

  it('accepts a stale version only within the grace period', () => {
    const current = { id: 'v2', publishedAt: d('2026-12-01T10:00:00Z') };
    expect(() => assertVersionAcceptable({ id: 'v1', formId: 'f' }, current, 24, NOW)).not.toThrow();
    expectDomain(() => assertVersionAcceptable({ id: 'v1', formId: 'f' }, current, 1, NOW), 'FORM_VERSION_STALE');
  });
});
