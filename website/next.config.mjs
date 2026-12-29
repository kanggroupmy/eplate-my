/** @type {import('next').NextConfig} */
const nextConfig = {
  trailingSlash: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      { key: 'Content-Security-Policy', value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'" },
      { key: 'Strict-Transport-Security', value: 'max-age=31536000' }
    ] },
    /* Pictures of the turning car. Their address carries a version (VERSION in CarTurn.tsx), so browsers may keep them. */
    { source: '/images/turn/:path*', has: [{ type: 'query', key: 'v' }], headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
    /* The VOC (geran) reader, also behind a version (READER in lib/voc.ts). */
    { source: '/reader/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] }];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "www.timeteccloud.com"
      }
    ]
  },
  async redirects() {
    return [
      {
        source: "/order.html",
        destination: "/order",
        permanent: true
      },
      /* The old price guide competed with the price page in Google. */
      {
        source: "/blog/eplate-price-malaysia-rm150",
        destination: "/jpjeplate-price-malaysia/",
        permanent: true
      }
    ];
  }
};

export default nextConfig;
