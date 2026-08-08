import type { ReactNode } from 'react';
import { Providers } from './providers';

export const metadata = {
  title: 'OpsFlow',
  description: 'Institutional operations platform',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: 'Georgia, serif', margin: 0 }}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
