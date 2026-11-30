import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: 'export',
  basePath: process.env.PAGES_BASE_PATH || '',
  env: { NEXT_PUBLIC_MARKETPLACE_BASE_PATH: process.env.PAGES_BASE_PATH || '' },
  trailingSlash: true,
  images: { unoptimized: true },
  transpilePackages: ['motion'],
};

export default nextConfig;
