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
};
