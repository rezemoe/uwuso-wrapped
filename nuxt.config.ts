export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: false },
  css: ['~/assets/css/main.css'],

  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      title: 'uwu.so Wrapped',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1.0, viewport-fit=cover' },
        // the access key is in the URL, so keep it out of search engines and referrers
        { name: 'robots', content: 'noindex, nofollow' },
        { name: 'referrer', content: 'no-referrer' },
      ],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Rubik:wght@500;700;900&family=Zen+Maru+Gothic:wght@700;900&family=JetBrains+Mono:wght@700&display=swap',
        },
      ],
    },
  },

  runtimeConfig: {
    // set NUXT_TRUST_PROXY=true only when running behind a reverse proxy that sets X-Forwarded-For
    trustProxy: false,
    // NUXT_REVEAL_TWIN=true shows the twin's username; off by default so other users stay anonymous
    revealTwin: false,
    public: {
      // NUXT_PUBLIC_MIGRATION_URL: where the "open the survey" button goes
      migrationUrl: '',
    },
  },

  // server-only data (stats + hashed keys), bundled with the server and never served to browsers
  nitro: {
    serverAssets: [{ baseName: 'wrapped', dir: './server/data' }],
  },
})
