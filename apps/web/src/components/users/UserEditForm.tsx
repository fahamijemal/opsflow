'use client';

import { useMutation } from '@tanstack/react-query';
import type { AuthUserDto, UpdateUserRequest } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import { useState, type FormEvent } from 'react';
import { ApiError, apiFetch } from '@/lib/api';

type Props = {
  user: AuthUserDto;
  onClose: () => void;
  onSaved: () => Promise<void>;
};

export function UserEditForm({ user, onClose, onSaved }: Props) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [phone, setPhone] = useState(user.phone ?? '');
  const [department, setDepartment] = useState(user.department ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (body: UpdateUserRequest) =>
      apiFetch<AuthUserDto>(API_PATHS.user(user.id), {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    onSuccess: async () => {
      await onSaved();
      onClose();
    },
    onError: (err: unknown) =>
      setError(err instanceof ApiError ? err.message : 'Failed to update user'),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const body: UpdateUserRequest = {
      displayName,
      phone: phone || null,
      department: department || null,
    };
    if (password) body.password = password;
    mutation.mutate(body);
  }

  return (
    <section className="opsflow-card mb-6">
      <h2 className="mb-4 text-base font-semibold">Edit {user.displayName}</h2>
      <form onSubmit={submit} className="grid max-w-xl gap-3">
        <label className="grid gap-1 text-sm font-medium">Name<input className="opsflow-input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required /></label>
        <label className="grid gap-1 text-sm font-medium">Phone<input className="opsflow-input" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        <label className="grid gap-1 text-sm font-medium">Department<input className="opsflow-input" value={department} onChange={(e) => setDepartment(e.target.value)} /></label>
        <label className="grid gap-1 text-sm font-medium">New password (optional)<input className="opsflow-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} autoComplete="new-password" /></label>
        {error ? <p role="alert" className="m-0 text-sm text-opsflow-danger">{error}</p> : null}
        <div className="flex gap-3">
          <button type="submit" disabled={mutation.isPending} className="opsflow-btn-primary">{mutation.isPending ? 'Saving…' : 'Save changes'}</button>
          <button type="button" onClick={onClose} className="text-sm text-opsflow-text-secondary hover:underline">Cancel</button>
        </div>
      </form>
    </section>
  );
}
