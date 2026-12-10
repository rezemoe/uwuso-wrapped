// The key lives in the URL path: never send it onward as a Referer and keep pages out of search results.
export default defineEventHandler((event) => {
  setResponseHeaders(event, {
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex, nofollow',
    'X-Content-Type-Options': 'nosniff',
  })
})
