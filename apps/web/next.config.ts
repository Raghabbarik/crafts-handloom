import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  compress: true,
  poweredByHeader: false,
  images: {
    unoptimized: true,
  },
  async rewrites() {
    const backendOrigin =
      process.env.BACKEND_PROXY_ORIGIN ||
      (process.env.VERCEL === '1' ? 'https://analysts-uncertainty-encourages-inbox.trycloudflare.com' : '');
    if (!backendOrigin) return [];
    const cleanOrigin = backendOrigin.replace(/\/$/, '');
    return {
      beforeFiles: [
        {
          source: '/api/:path*',
          destination: `${cleanOrigin}/api/:path*`,
        },
      ],
    };
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'geolocation=(self), camera=(self), microphone=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
