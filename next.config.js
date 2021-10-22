const { withSentryConfig } = require('@sentry/nextjs');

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

const sentryWebpackPluginOptions = {
  // Additional config options for the Sentry Webpack plugin. Keep in mind that
  // the following options are set automatically, and overriding them is not
  // recommended:
  //   release, url, org, project, authToken, configFile, stripPrefix,
  //   urlPrefix, include, ignore

  silent: true, // Suppresses all logs
  // For all available options, see:
  // https://github.com/getsentry/sentry-webpack-plugin#options.
};

module.exports = withSentryConfig(
  {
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
  },
  sentryWebpackPluginOptions,
);
