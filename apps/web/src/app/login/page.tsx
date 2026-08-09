'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUserDto, LoginResponseData } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ApiError, apiFetch } from '@/lib/api';
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from '@/lib/auth-token';

export default function LoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('admin@dev.local');
  const [password, setPassword] = useState('');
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
    if (meQuery.isSuccess) {
      router.replace('/');
    }
  }, [meQuery.isSuccess, router]);

  const loginMutation = useMutation({
    mutationFn: async () => {
      const data = await apiFetch<LoginResponseData>(API_PATHS.authLogin, {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      return data;
    },
    onSuccess: async (data) => {
      setAccessToken(data.accessToken);
      setHasToken(true);
      await queryClient.setQueryData(['auth', 'me'], data.user);
      router.replace('/');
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
    <main style={{ padding: '3rem 1.5rem', maxWidth: 420, margin: '0 auto' }}>
      <p style={{ letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.7 }}>
        OpsFlow
      </p>
      <h1 style={{ fontSize: '1.75rem', margin: '0.5rem 0 1.5rem' }}>Sign in</h1>
      <form onSubmit={onSubmit} style={{ display: 'grid', gap: '0.75rem' }}>
        <label style={{ display: 'grid', gap: 4 }}>
          <span>Email</span>
          <input
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{ padding: '0.5rem 0.6rem', fontSize: '1rem' }}
          />
        </label>
        <label style={{ display: 'grid', gap: 4 }}>
          <span>Password</span>
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={{ padding: '0.5rem 0.6rem', fontSize: '1rem' }}
          />
        </label>
        {formError ? (
          <p role="alert" style={{ color: '#8b1e1e', margin: 0 }}>
            {formError}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={loginMutation.isPending}
          style={{ padding: '0.6rem 1rem', fontSize: '1rem', cursor: 'pointer' }}
        >
          {loginMutation.isPending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      {hasToken && meQuery.isError ? (
        <p style={{ marginTop: '1rem' }}>
          Stored session invalid.{' '}
          <button
            type="button"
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
    </main>
  );
}
