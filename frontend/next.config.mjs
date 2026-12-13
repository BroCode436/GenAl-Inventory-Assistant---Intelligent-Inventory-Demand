/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    const rawBase = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000';
    const apiBase = rawBase.replace(/\/+$/, '');
    return [
      {
        source: '/api/:path*',
        destination: `${apiBase}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
