/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    localPatterns: [
      {
        pathname: '/api/media/file/**',
      },
    ],
  },
  // Packages with Cloudflare Workers (workerd) specific code
  // Read more: https://opennext.js.org/cloudflare/howtos/workerd
  serverExternalPackages: ['jose', 'pg-cloudflare'],

  // experimental.inlineCss was tried for PageSpeed (22 Nov 2026, PR 545) and pushed the Worker past the
  // 64 MiB uncompressed limit (the CSS is copied into every server bundle), so production refused the deploy.
  // Do not turn it on again without measuring the Worker size first.


  // Fewer, larger CSS files: PageSpeed (5 Dec 2026) showed 12+ small render-blocking CSS chunks on the home page.
  // 'loose' merges them (no inlining, so the Worker size is unchanged). Measure PageSpeed after deploy.
  experimental: { cssChunking: 'loose' },

  // Your Next.js config here
  webpack: (webpackConfig: any) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
}

export default nextConfig
