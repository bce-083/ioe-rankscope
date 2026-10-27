/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['better-sqlite3'],
  outputFileTracingIncludes: { '/**': ['./data/rankscope.db', './data/*.csv', './data/*.md'] },
};
export default nextConfig;