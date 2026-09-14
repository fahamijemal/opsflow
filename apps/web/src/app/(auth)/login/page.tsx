'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUserDto } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import { signIn } from 'next-auth/react';
import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ApiError, apiFetch } from '@/lib/api';
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from '@/lib/auth-token';
import { homePathForRole, setRoleHint } from '@/lib/post-auth-home';

export default function LoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [hasToken, setHasToken] = useState(false);

  useEffect(() => {
    setHasToken(!!getAccessToken());
  }, []);

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: hasToken,
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  useEffect(() => {
    if (meQuery.isSuccess && meQuery.data) {
      setRoleHint(meQuery.data.roleCode);
      router.replace(homePathForRole(meQuery.data.roleCode));
    }
  }, [meQuery.isSuccess, meQuery.data, router]);

  const loginMutation = useMutation({
    mutationFn: async () => {
      const result = await signIn('credentials', {
        email,
        password,
        redirect: false,
      });
      if (!result || result.error) {
        throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
      }
      // Bridge Nest JWT from NextAuth session into localStorage for apiFetch.
      const sessionRes = await fetch('/api/auth/session');
      const session = (await sessionRes.json()) as { accessToken?: string };
      if (!session.accessToken) {
        throw new ApiError(500, 'REQUEST_FAILED', 'Session missing access token');
      }
      return session.accessToken;
    },
    onSuccess: async (accessToken) => {
      setAccessToken(accessToken);
      setHasToken(true);
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      const me = await apiFetch<AuthUserDto>(API_PATHS.authMe);
      setRoleHint(me.roleCode);
      router.replace(homePathForRole(me.roleCode));
    },
    onError: (err: unknown) => {
      if (err instanceof ApiError) {
        setFormError(err.message);
        return;
      }
      setFormError('Login failed');
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    loginMutation.mutate();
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

        <form onSubmit={onSubmit} className="grid gap-4">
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
          <div className="grid gap-1.5">
            <div className="flex items-center justify-between text-sm">
              <label
                htmlFor="login-password"
                className="font-medium text-opsflow-text-primary"
              >
                Password
              </label>
              <Link
                href="/login/forgot"
                className="text-opsflow-sidebar-accent hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="opsflow-input pr-10"
              />
              <button
                type="button"
                className="absolute right-2 top-1/2 -translate-y-1/2 px-1 text-xs text-opsflow-text-muted hover:text-opsflow-text-secondary"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>
          {formError ? (
            <p role="alert" className="text-sm text-opsflow-danger">
              {formError}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={loginMutation.isPending}
            className="opsflow-btn-primary w-full"
          >
            {loginMutation.isPending ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        {hasToken && meQuery.isError ? (
          <p className="mt-4 text-sm text-opsflow-text-secondary">
            Stored session invalid.{' '}
            <button
              type="button"
              className="text-opsflow-sidebar-accent underline"
              onClick={() => {
                clearAccessToken();
                setHasToken(false);
                queryClient.removeQueries({ queryKey: ['auth', 'me'] });
              }}
            >
              Clear token
            </button>
          </p>
        ) : null}

        <div className="mt-6 border-t border-opsflow-border pt-4 text-center text-sm text-opsflow-text-muted">
          Client?{' '}
          <Link
            href="/register"
            className="text-opsflow-sidebar-accent hover:underline"
          >
            Create a client account
          </Link>
        </div>
      </div>
    </main>
  );
}
