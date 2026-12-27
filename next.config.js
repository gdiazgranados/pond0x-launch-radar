/** @type {import('next').NextConfig} */
// EXPERIMENTAL BRANCH ONLY: regardless of deployment environment, never expose
// the live dashboard, route handlers, auth, or public data from this artifact.
// Remove this restriction only in a separately reviewed production integration.
const nextConfig = {
  env: { POND0X_BRANCH_ISOLATED: "1" },
  images: { unoptimized: true },
  async redirects() {
    return [
      { source: "/", destination: "/rewards-preview", permanent: false },
      {
        source: "/:path((?!rewards-preview$|_next/static(?:/|$)).+)",
        destination: "/rewards-preview",
        permanent: false,
      },
    ]
  },
}
module.exports = nextConfig
