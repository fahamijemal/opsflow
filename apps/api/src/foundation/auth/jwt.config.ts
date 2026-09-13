export type JwtAccessPayload = {
  sub: string;
  email: string;
  roleCode: string;
  clientId: string | null;
  isPlatformAdmin: boolean;
};

/** Parse JWT_EXPIRES_IN values like `8h`, `30m`, `3600` into seconds. */
export function expiresInToSeconds(value: string, fallback = 28800): number {
  const trimmed = value.trim();
  const match = /^(\d+)([smhd])?$/i.exec(trimmed);
  if (!match) {
    return fallback;
  }
  const amount = Number(match[1]);
  const unit = (match[2] ?? 's').toLowerCase();
  const multipliers: Record<string, number> = {
    s: 1,
    m: 60,
    h: 3600,
    d: 86400,
  };
  return amount * (multipliers[unit] ?? 1);
}

export function resolveJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const isLocal =
    nodeEnv === 'development' || nodeEnv === 'dev' || nodeEnv === '';

  if (secret) {
    return secret;
  }

  if (!isLocal) {
    throw new Error(
      'JWT_SECRET is required outside local development (set NODE_ENV=development for local defaults)',
    );
  }

  return 'opsflow-dev-jwt-secret-change-me';
}

export function resolveJwtExpiresIn(): string {
  return process.env.JWT_EXPIRES_IN?.trim() || '8h';
}
