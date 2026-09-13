'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import type { LoginResponseData, ResetPasswordPreviewDto } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { Suspense, useState, type FormEvent } from 'react';
import { ApiError, apiFetch } from '@/lib/api';
import { setAccessToken } from '@/lib/auth-token';
import { homePathForRole, setRoleHint } from '@/lib/post-auth-home';

function ResetPasswordForm() {
  const router = useRouter();
  const search = useSearchParams();
  const token = search.get('token') ?? '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const previewQuery = useQuery({
    queryKey: ['auth', 'reset-preview', token],
    enabled: !!token,
    retry: false,
    queryFn: () =>
      apiFetch<ResetPasswordPreviewDto>(
        API_PATHS.authResetPasswordPreview(token),
      ),
  });

  const resetMutation = useMutation({
    mutationFn: async () => {
      if (!token) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Reset token is missing');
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
      return apiFetch<LoginResponseData>(API_PATHS.authResetPassword, {
        method: 'POST',
        body: JSON.stringify({ token, password }),
      });
    },
    onSuccess: async (data) => {
      setAccessToken(data.accessToken);
      setRoleHint(data.user.roleCode);
      await signIn('credentials', {
        accessToken: data.accessToken,
        redirect: false,
      });
      router.replace(homePathForRole(data.user.roleCode));
    },
    onError: (err: unknown) => {
      if (err instanceof ApiError) {
        setFormError(err.message);
        return;
      }
      setFormError('Password reset failed');
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    resetMutation.mutate();
  }

  const preview = previewQuery.data;
  const previewError =
    previewQuery.error instanceof ApiError
      ? previewQuery.error.message
      : previewQuery.isError
        ? 'Reset token is invalid or expired'
        : null;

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
          Reset password
        </h1>
        <p className="mt-1 text-sm text-opsflow-text-secondary">
          Choose a new password for your account
        </p>

        {!token ? (
          <p role="alert" className="mt-6 text-sm text-opsflow-danger">
            Reset token is missing. Open the link from your email.
          </p>
        ) : null}

        {token && previewQuery.isLoading ? (
          <p className="mt-6 text-sm text-opsflow-text-secondary">
            Validating link…
          </p>
        ) : null}

        {token && previewError ? (
          <p role="alert" className="mt-6 text-sm text-opsflow-danger">
            {previewError}
          </p>
        ) : null}

        {preview ? (
          <form onSubmit={onSubmit} className="mt-6 grid gap-4">
            <p className="text-sm text-opsflow-text-secondary">
              Resetting password for{' '}
              <span className="font-medium text-opsflow-text-primary">
                {preview.email}
              </span>
            </p>
            <label className="grid gap-1.5 text-sm font-medium">
              New password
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
              disabled={resetMutation.isPending}
              className="opsflow-btn-primary w-full"
            >
              {resetMutation.isPending ? 'Saving…' : 'Reset password'}
            </button>
          </form>
        ) : null}

        <p className="mt-6 text-center text-sm">
          <Link
            href="/login"
            className="text-opsflow-text-muted hover:text-opsflow-text-secondary"
          >
            Back to sign in
          </Link>
        </p>
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-opsflow-auth-bg">
          Loading…
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
