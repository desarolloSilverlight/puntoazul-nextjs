/** @type {import('next').NextConfig} */
const nextConfig = {
  // En producción se eliminan los console.log/warn/info/debug; solo se conservan los console.error
  compiler: {
    removeConsole: { exclude: ["error"] },
  },
  async redirects() {
    return [
      {
        source: '/',
        destination: '/auth/login',
        permanent: true, // true = redirección permanente (301)
      },
    ];
  },
};

module.exports = nextConfig;
