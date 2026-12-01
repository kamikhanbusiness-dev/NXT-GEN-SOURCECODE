import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { FormSchema } from '@nxtgen/shared-types';
import { FormRenderer } from './FormRenderer';

const schema: FormSchema = {
  formKey: 'quote',
  versionNo: 1,
  title: 'Quote',
  fields: [
    { key: 'name', label: 'Name', type: 'text', validation: { required: true }, mapsTo: 'customer_name' },
    {
      key: 'service',
      label: 'Service',
      type: 'select',
      validation: { required: true },
      options: [
        { value: 'install', label: 'Install' },
        { value: 'repair', label: 'Repair' },
      ],
    },
    {
      key: 'rooms',
      label: 'Rooms',
      type: 'number',
      validation: { required: true, min: 1 },
      conditions: { mode: 'all', rules: [{ field: 'service', op: 'eq', value: 'install' }] },
    },
  ],
};

describe('FormRenderer (shared validator in the browser)', () => {
  it('shows server-identical errors and hides conditional fields', () => {
    const onSubmit = vi.fn();
    render(<FormRenderer schema={schema} onSubmit={onSubmit} />);
    expect(screen.queryByLabelText(/Rooms/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /send request/i }));
    expect(screen.getAllByRole('alert')).toHaveLength(2);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('reveals the conditional field and submits coerced values', () => {
    const onSubmit = vi.fn();
    render(<FormRenderer schema={schema} onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText(/Name/), { target: { value: ' Jane ' } });
    // Styled dropdown (Radix Select): open it, then pick the option, as a user would.
    fireEvent.pointerDown(screen.getByLabelText(/Service/), { button: 0, ctrlKey: false, pointerType: 'mouse' });
    fireEvent.click(screen.getByRole('option', { name: 'Install' }));
    fireEvent.change(screen.getByLabelText(/Rooms/), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: /send request/i }));
    expect(onSubmit).toHaveBeenCalledWith({ name: 'Jane', service: 'install', rooms: 3 });
  });
});
