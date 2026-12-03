import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { SetPasswordPage } from './SetPasswordPage';

const auth = vi.hoisted(() => ({
  status: 'signed_out' as string,
  session: null as null | { user: { email: string } },
  setPassword: vi.fn(),
}));
vi.mock('@/lib/auth', () => ({ useAuth: () => auth }));
vi.mock('@/app/layout/Sidebar', () => ({ BrandMark: () => null }));

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/auth/accept', element: <SetPasswordPage /> },
      { path: '/auth/reset', element: <SetPasswordPage /> },
      { path: '/', element: <p>Dashboard</p> },
      { path: '/login', element: <p>Login</p> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
}

const fill = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('SetPasswordPage', () => {
  beforeEach(() => {
    auth.status = 'signed_out';
    auth.session = null;
    auth.setPassword.mockReset().mockResolvedValue(undefined);
  });

  it('explains an expired or used link when there is no session', () => {
    renderAt('/auth/accept');
    expect(screen.getByText('This link has expired')).toBeTruthy();
    expect(screen.getByText(/Ask a super admin to send you a new invite/)).toBeTruthy();
  });

  it('asks an invited user to set a password, then opens the dashboard', async () => {
    auth.status = 'ready';
    auth.session = { user: { email: 'new@nxtgen.test' } };
    renderAt('/auth/accept');
    expect(screen.getByText('Welcome to NXTGEN Admin')).toBeTruthy();
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('new@nxtgen.test');

    fill(/^New password/, 'correct-horse-battery');
    fill(/^Confirm password/, 'correct-horse-battery');
    fireEvent.click(screen.getByRole('button', { name: 'Set password and continue' }));

    await waitFor(() => expect(auth.setPassword).toHaveBeenCalledWith('correct-horse-battery'));
    await screen.findByText('Dashboard');
  });

  it('rejects short and mismatched passwords without calling Supabase', async () => {
    auth.status = 'ready';
    auth.session = { user: { email: 'new@nxtgen.test' } };
    renderAt('/auth/reset');
    expect(screen.getByText('Choose a new password')).toBeTruthy();

    fill(/^New password/, 'short');
    fill(/^Confirm password/, 'different');
    fireEvent.click(screen.getByRole('button', { name: 'Save new password' }));

    expect(await screen.findByText('Use at least 10 characters')).toBeTruthy();
    expect(await screen.findByText('Passwords do not match')).toBeTruthy();
    expect(auth.setPassword).not.toHaveBeenCalled();
  });

  it('shows the error from Supabase and stays on the page', async () => {
    auth.status = 'ready';
    auth.session = { user: { email: 'new@nxtgen.test' } };
    auth.setPassword.mockRejectedValue(new Error('Choose a password different from your current one'));
    renderAt('/auth/reset');
    fill(/^New password/, 'correct-horse-battery');
    fill(/^Confirm password/, 'correct-horse-battery');
    fireEvent.click(screen.getByRole('button', { name: 'Save new password' }));
    expect(await screen.findByText('Choose a password different from your current one')).toBeTruthy();
  });
});
