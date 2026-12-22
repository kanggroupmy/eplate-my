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
    ] }];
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
      }
    ];
  }
};

export default nextConfig;
