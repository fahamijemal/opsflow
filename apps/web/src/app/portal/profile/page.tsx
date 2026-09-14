'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AuthUserDto,
  ClientDto,
  UpdateClientSelfRequest,
  UpdateMeRequest,
} from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, apiFetch } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-token';
import { PageHeader } from '@/components/ui/PageHeader';

/** DS-PORTAL-PROFILE — self user + client contact fields (customer-006 / 005). */
export default function PortalProfilePage() {
  const queryClient = useQueryClient();
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [website, setWebsite] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const meQuery = useQuery({
    queryKey: ['auth', 'me'],
    enabled: typeof window !== 'undefined' && !!getAccessToken(),
    queryFn: () => apiFetch<AuthUserDto>(API_PATHS.authMe),
  });

  const clientId = meQuery.data?.clientId ?? null;

  const clientQuery = useQuery({
    queryKey: ['clients', 'self', clientId],
    enabled: !!clientId,
    queryFn: () => apiFetch<ClientDto>(API_PATHS.client(clientId!)),
  });

  useEffect(() => {
    if (meQuery.data) {
      setDisplayName(meQuery.data.displayName ?? '');
      setPhone(meQuery.data.phone ?? '');
    }
  }, [meQuery.data]);

  useEffect(() => {
    if (!clientQuery.data) return;
    setPhone(clientQuery.data.phone ?? meQuery.data?.phone ?? '');
    setCompanyName(clientQuery.data.companyName ?? '');
    setJobTitle(clientQuery.data.jobTitle ?? '');
    setAddress(clientQuery.data.address ?? '');
    setCity(clientQuery.data.city ?? '');
    setCountry(clientQuery.data.country ?? '');
    setWebsite(clientQuery.data.website ?? '');
  }, [clientQuery.data, meQuery.data?.phone]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!clientId) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'No linked client profile');
      }
      const meBody: UpdateMeRequest = {
        displayName,
        phone: phone || null,
      };
      const clientBody: UpdateClientSelfRequest = {
        phone: phone || null,
        companyName: companyName || null,
        jobTitle: jobTitle || null,
        address: address || null,
        city: city || null,
        country: country || null,
        website: website || null,
      };
      await apiFetch<AuthUserDto>(API_PATHS.usersMe, {
        method: 'PATCH',
        body: JSON.stringify(meBody),
      });
      return apiFetch<ClientDto>(API_PATHS.client(clientId), {
        method: 'PATCH',
        body: JSON.stringify(clientBody),
      });
    },
    onSuccess: async () => {
      setFormError(null);
      setSaved(true);
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      await queryClient.invalidateQueries({ queryKey: ['clients', 'self'] });
    },
    onError: (err: unknown) => {
      setSaved(false);
      setFormError(
        err instanceof ApiError ? err.message : 'Failed to update profile',
      );
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaved(false);
    setFormError(null);
    saveMutation.mutate();
  }

  if (meQuery.isLoading || (clientId && clientQuery.isLoading)) {
    return <p className="text-opsflow-text-secondary">Loading profile…</p>;
  }

  if (!clientId) {
    return (
      <div>
        <PageHeader title="Profile" />
        <p role="alert" className="text-opsflow-danger">
          Your account is not linked to a client record.
        </p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Profile"
        subtitle="Update your contact details. Staff CRM notes are not shown here."
      />

      <form onSubmit={onSubmit} className="opsflow-card grid max-w-xl gap-3">
        <label className="grid gap-1 text-sm font-medium">
          Display name
          <input
            className="opsflow-input"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            required
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Email
          <input
            className="opsflow-input"
            value={meQuery.data?.email ?? ''}
            disabled
            readOnly
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Phone
          <input
            className="opsflow-input"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Company name
          <input
            className="opsflow-input"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Job title
          <input
            className="opsflow-input"
            value={jobTitle}
            onChange={(e) => setJobTitle(e.target.value)}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Address
          <input
            className="opsflow-input"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-medium">
            City
            <input
              className="opsflow-input"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Country
            <input
              className="opsflow-input"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
            />
          </label>
        </div>
        <label className="grid gap-1 text-sm font-medium">
          Website
          <input
            className="opsflow-input"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </label>

        {formError ? (
          <p role="alert" className="m-0 text-sm text-opsflow-danger">
            {formError}
          </p>
        ) : null}
        {saved ? (
          <p className="m-0 text-sm text-opsflow-success">Profile saved.</p>
        ) : null}

        <button
          type="submit"
          disabled={saveMutation.isPending}
          className="opsflow-btn-primary w-fit"
        >
          {saveMutation.isPending ? 'Saving…' : 'Save profile'}
        </button>
      </form>
    </div>
  );
}
