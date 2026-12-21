import type { NextConfig } from 'next';

const config: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  async rewrites() {
    const endpoint = process.env.BACKEND_URL?.trim();
    if (!endpoint && process.env.VERCEL) {
      throw new Error('Set BACKEND_URL to your Render web service origin before deploying.');
    }
    const backend = new URL(endpoint || 'http://127.0.0.1:4000');
    const local = ['127.0.0.1', 'localhost', '[::1]'].includes(backend.hostname);
    if (
      (backend.protocol !== 'https:' && !(local && backend.protocol === 'http:')) ||
      backend.pathname !== '/' || backend.search || backend.hash || backend.username || backend.password
    ) {
      throw new Error('BACKEND_URL must be an HTTPS origin without a path, e.g. https://your-api.onrender.com');
    }
    return ['health', 'analyze', 'review'].map((route) => ({
      source: `/api/${route}`,
      destination: `${backend.origin}/api/${route}`,
    }));
  },
  async headers() {
    return [
      {
        source: '/review/:path*',
        headers: [
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
    ];
  },
  devIndicators: false,
  allowedDevOrigins: ['*.localhost'],
  experimental: { cpus: 2 },
};
export default config;
