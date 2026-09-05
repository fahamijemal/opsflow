import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import type { LoginResponseData } from '@opsflow/shared';
import { API_PATHS } from '@opsflow/shared';

declare module 'next-auth' {
  interface User {
    accessToken?: string;
  }
  interface Session {
    accessToken?: string;
  }
}

const apiBase =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') ||
  'http://localhost:3001';

export const { handlers, signIn, signOut, auth } = NextAuth({
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  providers: [
    Credentials({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
        accessToken: { label: 'Access Token', type: 'text' },
      },
      async authorize(credentials) {
        const accessToken =
          typeof credentials?.accessToken === 'string'
            ? credentials.accessToken.trim()
            : '';
        if (accessToken) {
          const meRes = await fetch(`${apiBase}${API_PATHS.authMe}`, {
            headers: { Authorization: `Bearer ${accessToken}` },
          });
          if (!meRes.ok) return null;
          const meJson = (await meRes.json()) as {
            data?: {
              id: string;
              email: string;
              name?: string;
              displayName?: string;
            };
          };
          const user = meJson.data;
          if (!user) return null;
          return {
            id: user.id,
            email: user.email,
            name: user.displayName || user.name || user.email,
            accessToken,
          };
        }

        const email =
          typeof credentials?.email === 'string'
            ? credentials.email.trim()
            : '';
        const password =
          typeof credentials?.password === 'string'
            ? credentials.password
            : '';
        if (!email || !password) return null;

        const res = await fetch(`${apiBase}${API_PATHS.authLogin}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        if (!res.ok) return null;
        const json = (await res.json()) as { data?: LoginResponseData };
        const data = json.data;
        if (!data?.accessToken || !data.user) return null;
        return {
          id: data.user.id,
          email: data.user.email,
          name: data.user.displayName || data.user.name,
          accessToken: data.accessToken,
        };
      },
    }),
  ],
  session: { strategy: 'jwt' },
  pages: {
    signIn: '/login',
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user?.accessToken) {
        token.accessToken = user.accessToken;
      }
      return token;
    },
    async session({ session, token }) {
      const accessToken =
        typeof token.accessToken === 'string' ? token.accessToken : undefined;
      if (accessToken) {
        session.accessToken = accessToken;
      }
      return session;
    },
  },
  trustHost: true,
});
