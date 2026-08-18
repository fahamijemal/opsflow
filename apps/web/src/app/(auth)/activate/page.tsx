'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';
import { ApiError, apiFetch } from '@/lib/api';
import { setAccessToken } from '@/lib/auth-token';
import type { LoginResponseData } from '@opsflow/shared';

/**
 * DS-AUTH-ACTIVATE — invite token activation UI.
 * API endpoint is not yet in shared contracts; posts to `/api/v1/auth/activate`
 * when available (ui-001 plan: stub until access invite API lands).
 */
function ActivateForm() {
  const router = useRouter();
  const search = useSearchParams();
  const token = search.get('token') ?? '';

  const [name] = useState(() => search.get('name') ?? '—');
  const [email] = useState(() => search.get('email') ?? '—');
  const [role] = useState(() => search.get('role') ?? '—');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const activateMutation = useMutation({
    mutationFn: async () => {
      if (!token) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Activation token is missing');
      }
      if (password.length < 8) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          'Password must be at least 8 characters',
        );
      }
      if (password !== confirm) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Passwords do not match');
      }
      return apiFetch<LoginResponseData>('/api/v1/auth/activate', {
        method: 'POST',
        body: JSON.stringify({ token, password }),
      });
    },
    onSuccess: (data) => {
      setAccessToken(data.accessToken);
      router.replace('/dashboard');
    },
    onError: (err: unknown) => {
      if (err instanceof ApiError) {
        setFormError(err.message);
        return;
      }
      setFormError('Activation failed');
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    activateMutation.mutate();
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-opsflow-auth-bg px-4 py-12">
      <div className="mb-8 text-center">
        <div className="text-2xl font-bold text-opsflow-text-primary">OpsFlow</div>
        <div className="mt-1 text-xs font-medium tracking-wide text-opsflow-text-secondary">
          Management Suite
        </div>
      </div>

      <div className="w-full max-w-[400px] rounded-card border border-opsflow-border bg-opsflow-surface p-8 shadow-card">
        <h1 className="font-display text-2xl font-semibold text-opsflow-text-primary">
          Welcome to OpsFlow
        </h1>
        <p className="mt-1 text-sm text-opsflow-text-secondary">
          Set a password to activate your account
        </p>

        <dl className="mt-6 grid gap-3 rounded-card bg-opsflow-page-bg p-4 text-sm">
          <div>
            <dt className="text-opsflow-text-muted">Name</dt>
            <dd className="font-medium text-opsflow-text-primary">{name}</dd>
          </div>
          <div>
            <dt className="text-opsflow-text-muted">Email</dt>
            <dd className="font-medium text-opsflow-text-primary">{email}</dd>
          </div>
          <div>
            <dt className="text-opsflow-text-muted">Role</dt>
            <dd className="font-medium text-opsflow-text-primary">{role}</dd>
          </div>
        </dl>

        <form onSubmit={onSubmit} className="mt-6 grid gap-4">
          <label className="grid gap-1.5 text-sm font-medium">
            Password
            <input
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              className="opsflow-input"
              placeholder="At least 8 characters"
            />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Confirm password
            <input
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              minLength={8}
              className="opsflow-input"
            />
          </label>
          {formError ? (
            <p role="alert" className="text-sm text-opsflow-danger">
              {formError}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={activateMutation.isPending}
            className="opsflow-btn-primary w-full"
          >
            {activateMutation.isPending ? 'Activating…' : 'Activate account'}
          </button>
        </form>
      </div>

      <p className="mt-6 text-center text-sm text-opsflow-text-muted">© OpsFlow</p>
    </main>
  );
}

export default function ActivatePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-opsflow-auth-bg">
          Loading…
        </div>
      }
    >
      <ActivateForm />
    </Suspense>
  );
}
