import { describe, expect, it } from 'vitest';
import type { FieldDefinition, FormSchema } from './schema';
import { validateFormDefinition, validateSubmission, visibleFieldKeys } from './validate';

const fields: FieldDefinition[] = [
  { key: 'full_name', label: 'Name', type: 'text', validation: { required: true }, mapsTo: 'customer_name' },
  { key: 'email', label: 'Email', type: 'email', validation: { required: true }, mapsTo: 'email' },
  {
    key: 'service',
    label: 'Service',
    type: 'select',
    validation: { required: true },
    options: [
      { value: 'installation', label: 'Install' },
      { value: 'repairs', label: 'Repair' },
    ],
  },
  {
    key: 'rooms',
    label: 'Rooms',
    type: 'number',
    validation: { required: true, min: 1, max: 20, step: 1 },
    conditions: { mode: 'all', rules: [{ field: 'service', op: 'eq', value: 'installation' }] },
  },
  {
    key: 'big_job',
    label: 'Big job notes',
    type: 'textarea',
    validation: { required: true },
    conditions: { mode: 'all', rules: [{ field: 'rooms', op: 'gt', value: 4 }] },
  },
  { key: 'postcode', label: 'Postcode', type: 'postcode', validation: { required: true } },
  { key: 'when', label: 'When', type: 'date', validation: { minDate: 'today' } },
  { key: 'consent', label: 'Consent', type: 'checkbox', validation: { required: true } },
];
const schema: FormSchema = { formKey: 'quote', versionNo: 1, title: 'Quote', fields };
const base = { full_name: ' Jane ', email: 'JANE@Example.com', service: 'repairs', postcode: 'ng11aa', consent: 'on' };

describe('validateSubmission', () => {
  it('accepts a valid submission, coerces values and drops hidden fields', () => {
    const r = validateSubmission(schema, { ...base, rooms: '3' }, { today: '2026-11-26' });
    expect(r.errors).toEqual({});
    expect(r.valid).toBe(true);
    expect(r.values).toMatchObject({
      full_name: 'Jane',
      email: 'jane@example.com',
      postcode: 'NG1 1AA',
      consent: true,
    });
    expect(r.values).not.toHaveProperty('rooms'); // hidden: service is repairs
  });

  it('requires conditional fields only when visible, cascading through chains', () => {
    const r = validateSubmission(schema, { ...base, service: 'installation', rooms: '6' }, { today: '2026-11-26' });
    expect(r.errors.big_job).toEqual(['This field is required']);
    const ok = validateSubmission(schema, { ...base, service: 'installation', rooms: 2 }, { today: '2026-11-26' });
    expect(ok.valid).toBe(true);
    // rooms hidden -> big_job hidden even if rooms value is large
    expect(visibleFieldKeys(schema, { service: 'repairs', rooms: 10 }).has('big_job')).toBe(false);
  });

  it('enforces option membership, numeric bounds/step, dates and unticked consent', () => {
    const r = validateSubmission(
      schema,
      { ...base, service: 'installation', rooms: 2.5, when: '2026-11-01', consent: false },
      { today: '2026-11-26' },
    );
    expect(r.errors.rooms).toEqual(['Must be in steps of 1']);
    expect(r.errors.when?.[0]).toMatch(/on or after 2026-11-26/);
    expect(r.errors.consent).toBeDefined();
    expect(validateSubmission(schema, { ...base, service: 'hack' }).errors.service).toBeDefined();
  });

  it('reports unknown keys without failing', () => {
    const r = validateSubmission(schema, { ...base, injected: 'x' });
    expect(r.unknownKeys).toEqual(['injected']);
    expect(r.values).not.toHaveProperty('injected');
  });
});

describe('validateFormDefinition', () => {
  it('passes the sample definition', () => {
    expect(validateFormDefinition(fields)).toEqual([]);
  });
  it('catches forward/unknown condition references, duplicate keys and missing contact mapping', () => {
    const issues = validateFormDefinition([
      {
        key: 'a',
        label: 'A',
        type: 'text',
        validation: {},
        conditions: { mode: 'all', rules: [{ field: 'b', op: 'truthy' }] },
      },
      { key: 'b', label: 'B', type: 'select', validation: {}, options: [] },
      { key: 'b', label: 'B2', type: 'text', validation: { pattern: '(' } },
    ]);
    const messages = issues.map((i) => i.message).join('\n');
    expect(messages).toMatch(/must be an earlier published field/);
    expect(messages).toMatch(/Duplicate field key/);
    expect(messages).toMatch(/at least one option/);
    expect(messages).toMatch(/not a valid regular expression/);
    expect(messages).toMatch(/"email" or "phone"/);
  });
});
