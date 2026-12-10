<script setup lang="ts">
const route = useRoute()
// the link carries the access key base58-encoded; the API itself takes the plain key
const key = decodeKey(String(route.params.access_key))
const year = route.query.year

// Client-side only: the key is sent in an Authorization header, so rate limiting sees the visitor's
// real IP and the data never ends up inside the server-rendered HTML.
const { data, status } = useFetch('/api/wrapped', {
  immediate: key !== null, // not valid base58: no request at all
  headers: { authorization: `Bearer ${key}` },
  query: year ? { year } : undefined,
  key: 'wrapped',
  server: false,
  lazy: true,
  retry: false,
  default: () => null,
})

const pending = computed(() => key !== null && (status.value === 'idle' || status.value === 'pending'))
</script>

<template>
  <WrappedStory :payload="data" :pending="pending" />
</template>
