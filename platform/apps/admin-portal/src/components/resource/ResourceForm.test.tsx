import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ResourceForm, type FieldSpec } from './ResourceForm';

const leadFields: FieldSpec[] = [
  { name: 'fullName', label: 'Name', type: 'text', required: true, min: 2, max: 160 },
  { name: 'email', label: 'Email', type: 'text', email: true, nullable: true },
  { name: 'phone', label: 'Phone', type: 'text', phone: true, nullable: true },
  { name: 'postcode', label: 'Postcode', type: 'text', postcode: true, nullable: true },
  {
    name: 'status',
    label: 'Status',
    type: 'select',
    options: [
      { value: 'new', label: 'New' },
      { value: 'lost', label: 'Lost' },
    ],
  },
  { name: 'lostReason', label: 'Lost reason', type: 'text', showIf: (v) => v.status === 'lost' },
];
const eitherContact = (v: Record<string, unknown>): Record<string, string> =>
  !String(v.email ?? '').trim() && !String(v.phone ?? '').trim() ? { email: 'Enter an email or a phone number' } : {};

function setup(onSubmit = vi.fn().mockResolvedValue(undefined)) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ResourceForm
        open
        title="New lead"
        fields={leadFields}
        onClose={() => {}}
        onSubmit={onSubmit}
        validate={eitherContact}
        defaults={{ status: 'new' }}
      />
    </QueryClientProvider>,
  );
  const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Create' }));
  return { onSubmit, type, submit };
}

describe('ResourceForm validation', () => {
  it('requires an email or a phone number', async () => {
    const { onSubmit, type, submit } = setup();
    type(/Name/, 'Jane Smith');
    submit();
    expect(await screen.findByText('Enter an email or a phone number')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a non-UK phone number and a malformed postcode', async () => {
    const { onSubmit, type, submit } = setup();
    type(/Name/, 'Jane Smith');
    type(/Phone/, '12345');
    type(/Postcode/, 'NOTAPOSTCODE');
    submit();
    expect(await screen.findByText(/Enter a UK phone number/)).toBeInTheDocument();
    expect(screen.getByText(/Enter a UK postcode/)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('sends clean values and leaves hidden fields out', async () => {
    const { onSubmit, type, submit } = setup();
    type(/Name/, '  Jane Smith ');
    type(/Phone/, '07700 900000');
    type(/Postcode/, 'ng11aa');
    submit();
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    const body = onSubmit.mock.calls[0]![0] as Record<string, unknown>;
    expect(body).toMatchObject({
      fullName: 'Jane Smith',
      phone: '07700 900000',
      postcode: 'NG1 1AA',
      email: null,
      status: 'new',
    });
    expect(body).not.toHaveProperty('lostReason');
  });

  it('shows a conditional field only when it applies', () => {
    setup();
    expect(screen.queryByLabelText(/Lost reason/)).toBeNull();
  });

  it('shows and validates the conditional field once its condition is met', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ResourceForm
          open
          title="Edit lead"
          fields={leadFields}
          onClose={() => {}}
          onSubmit={vi.fn()}
          defaults={{ status: 'lost' }}
          validate={(v): Record<string, string> =>
            v.status === 'lost' && !v.lostReason ? { lostReason: 'Say why the lead was lost' } : {}
          }
        />
      </QueryClientProvider>,
    );
    expect(screen.getByLabelText(/Lost reason/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Name/), { target: { value: 'Jane Smith' } });
    fireEvent.change(screen.getByLabelText(/Phone/), { target: { value: '07700 900000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(await screen.findByText('Say why the lead was lost')).toBeInTheDocument();
  });
});
