const securityHeaders = [
  {
    key: 'X-XSS-Protection',
    value: '1; mode=block',
  },
  {
    key: 'X-Frame-Options',
    value: 'SAMEORIGIN',
  },
];

module.exports = {
  async rewrites() {
    return [
      {
        source: '/shipworthy.js',
        destination: 'https://cdn.splitbee.io/sb.js',
      },
      {
        source: '/_shipworthy/:slug',
        destination: 'https://hive.splitbee.io/:slug',
      },
    ];
  },

  async headers() {
    return [
      {
        // Apply these headers to all routes in your application.
        source: '/(.*)',
        headers: securityHeaders,
      },
    ];
  },
};
