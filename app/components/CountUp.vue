<script setup>
import { onMounted, ref } from 'vue'

const props = defineProps({
  value: { type: Number, required: true },
  duration: { type: Number, default: 1400 },
  decimals: { type: Number, default: 0 },
})

const shown = ref(0)
const nf = (n) =>
  n.toLocaleString('en-US', { minimumFractionDigits: props.decimals, maximumFractionDigits: props.decimals })

onMounted(() => {
  const start = performance.now()
  const tick = (now) => {
    const t = Math.min(1, (now - start) / props.duration)
    const eased = 1 - Math.pow(1 - t, 4)
    shown.value = props.value * eased
    if (t < 1) requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})
</script>

<template>{{ nf(shown) }}</template>
