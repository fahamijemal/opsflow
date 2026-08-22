import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@opsflow/shared'],
  async redirects() {
    return [
      {
        source: '/admin/users',
        destination: '/users',
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
