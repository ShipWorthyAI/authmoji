module.exports = {
  async rewrites() {
    return [
      {
        source: '/tesla.js',
        destination: 'https://cdn.splitbee.io/sb.js',
      },
      {
        source: '/_tesla/:slug',
        destination: 'https://hive.splitbee.io/:slug',
      },
    ];
  },
};
