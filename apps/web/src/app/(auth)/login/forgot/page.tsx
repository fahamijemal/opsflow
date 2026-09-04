'use client';

import { useMutation } from '@tanstack/react-query';
import type { ForgotPasswordResponse } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { ApiError, apiFetch } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<ForgotPasswordResponse | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      return apiFetch<ForgotPasswordResponse>(API_PATHS.authForgotPassword, {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
    },
    onSuccess: (data) => {
      setResult(data);
    },
    onError: (err: unknown) => {
      if (err instanceof ApiError) {
        setFormError(err.message);
        return;
      }
      setFormError('Request failed');
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setResult(null);
    mutation.mutate();
  }

  async function copyResetUrl(url: string) {
    const absolute =
      url.startsWith('http')
        ? url
        : typeof window !== 'undefined'
          ? `${window.location.origin}${url}`
          : url;
    await navigator.clipboard.writeText(absolute);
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
              Management Suite
            </div>
          </div>
        </div>

        <h1 className="font-display text-2xl font-semibold text-opsflow-text-primary">
          Forgot password
        </h1>
        <p className="mt-1 text-sm text-opsflow-text-secondary">
          Enter your email and we will send a reset link if an active account
          exists.
        </p>

        {result ? (
          <div className="mt-6 grid gap-3 text-sm text-opsflow-text-secondary">
            <p>
              {result.emailSent
                ? 'If an account exists for that email, a reset link has been sent.'
                : result.resetUrl
                  ? 'Email was not sent (SMTP not configured). Use the one-time link below.'
                  : 'If an account exists for that email, check your inbox for a reset link. Otherwise contact your administrator.'}
            </p>
            {result.resetUrl ? (
              <div className="rounded-card bg-opsflow-page-bg p-3">
                <p className="break-all font-mono text-xs text-opsflow-text-primary">
                  {result.resetUrl.startsWith('http')
                    ? result.resetUrl
                    : typeof window !== 'undefined'
                      ? `${window.location.origin}${result.resetUrl}`
                      : result.resetUrl}
                </p>
                <button
                  type="button"
                  className="mt-2 text-sm font-medium text-opsflow-sidebar-accent underline"
                  onClick={() => void copyResetUrl(result.resetUrl!)}
                >
                  Copy link
                </button>
              </div>
            ) : null}
            <Link
              href="/login"
              className="text-sm font-medium text-opsflow-sidebar-accent underline"
            >
              Back to sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-6 grid gap-4">
            <label className="grid gap-1.5 text-sm font-medium text-opsflow-text-primary">
              Email Address
              <input
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="opsflow-input"
                placeholder="you@company.com"
              />
            </label>
            {formError ? (
              <p role="alert" className="text-sm text-opsflow-danger">
                {formError}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={mutation.isPending}
              className="opsflow-btn-primary w-full"
            >
              {mutation.isPending ? 'Sending…' : 'Send reset link'}
            </button>
            <Link
              href="/login"
              className="text-center text-sm text-opsflow-text-muted hover:text-opsflow-text-secondary"
            >
              Back to sign in
            </Link>
          </form>
        )}
      </div>
    </main>
  );
}
