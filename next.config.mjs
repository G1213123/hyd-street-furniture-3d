/** @type {import('next').NextConfig} */
const isProd = process.env.NODE_ENV === 'production';
const basePath =
  typeof process.env.NEXT_PUBLIC_BASE_PATH === 'string'
    ? process.env.NEXT_PUBLIC_BASE_PATH
    : isProd
      ? '/hyd-street-furniture-3d'
      : '';

const nextConfig = {
  output: 'export',
  basePath,
  assetPrefix: basePath ? `${basePath}/` : undefined,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
