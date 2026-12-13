/** @type {import('next').NextConfig} */
const isProd = process.env.NODE_ENV === 'production';

const nextConfig = {
  output: 'export',
  basePath: isProd ? '/hyd-street-furniture-3d' : '',
  assetPrefix: isProd ? '/hyd-street-furniture-3d/' : undefined,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
