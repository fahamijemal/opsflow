'use client';

import { useMutation } from '@tanstack/react-query';
import type { ClientRegisterResponse } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { ApiError, apiFetch } from '@/lib/api';

export default function RegisterPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [type, setType] = useState<'individual' | 'organization'>(
    'individual',
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<ClientRegisterResponse | null>(null);

  const registerMutation = useMutation({
    mutationFn: async () => {
      return apiFetch<ClientRegisterResponse>(API_PATHS.authClientRegister, {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          displayName,
          phone: phone || null,
          companyName: companyName || null,
          type,
        }),
      });
    },
    onSuccess: (data) => {
      setResult(data);
      setFormError(null);
    },
    onError: (err: unknown) => {
      if (err instanceof ApiError) {
        setFormError(err.message);
        return;
      }
      setFormError('Registration failed');
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    registerMutation.mutate();
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-opsflow-auth-bg px-4 py-12">
      <div className="w-full max-w-[400px] rounded-card border border-opsflow-border bg-opsflow-surface p-8 shadow-card">
        <div className="mb-8 flex items-center justify-center gap-3">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-md bg-opsflow-sidebar-bg text-lg font-bold text-white"
            aria-hidden
          >
            ∞
          </span>
          <div>
            <div className="font-display text-2xl font-semibold text-opsflow-text-primary">
              OpsFlow
            </div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-opsflow-sidebar-accent">
              Client portal
            </div>
          </div>
        </div>

        {result ? (
          <div className="grid gap-3 text-sm text-opsflow-text-secondary">
            <p className="text-opsflow-text-primary">
              Account created for <strong>{result.email}</strong>. Check your
              email to activate
              {result.emailSent ? '' : ', or use the link below'}.
            </p>
            {result.activateUrl ? (
              <p className="break-all rounded-md bg-opsflow-auth-bg p-3 text-xs">
                <Link
                  href={result.activateUrl}
                  className="text-opsflow-sidebar-accent underline"
                >
                  {result.activateUrl}
                </Link>
              </p>
            ) : null}
            <Link
              href="/login"
              className="text-center text-opsflow-sidebar-accent hover:underline"
            >
              Back to sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="grid gap-4">
            <label className="grid gap-1.5 text-sm font-medium text-opsflow-text-primary">
              Full name
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                className="opsflow-input"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-opsflow-text-primary">
              Email
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="opsflow-input"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-opsflow-text-primary">
              Password
              <input
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                className="opsflow-input"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-opsflow-text-primary">
              Phone (optional)
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="opsflow-input"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-opsflow-text-primary">
              Account type
              <select
                value={type}
                onChange={(e) =>
                  setType(e.target.value as 'individual' | 'organization')
                }
                className="opsflow-input"
              >
                <option value="individual">Individual</option>
                <option value="organization">Organization</option>
              </select>
            </label>
            {type === 'organization' ? (
              <label className="grid gap-1.5 text-sm font-medium text-opsflow-text-primary">
                Company name
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="opsflow-input"
                />
              </label>
            ) : null}
            {formError ? (
              <p role="alert" className="text-sm text-opsflow-danger">
                {formError}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={registerMutation.isPending}
              className="opsflow-btn-primary w-full"
            >
              {registerMutation.isPending
                ? 'Creating account…'
                : 'Create client account'}
            </button>
          </form>
        )}

        {!result ? (
          <div className="mt-6 border-t border-opsflow-border pt-4 text-center text-sm text-opsflow-text-muted">
            Already have an account?{' '}
            <Link
              href="/login"
              className="text-opsflow-sidebar-accent hover:underline"
            >
              Sign in
            </Link>
          </div>
        ) : null}
      </div>
    </main>
  );
}
