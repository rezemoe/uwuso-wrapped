<script setup>
import { ref } from 'vue'

const props = defineProps({
  name: { type: String, required: true },
  size: { type: String, default: '' },
})
const url = `https://uwu.so/raw/${encodeURIComponent(props.name)}`

// The biggest file's type isn't in the data: try image, then video, then a placeholder.
const mode = ref('img')
const loaded = ref(false)
const fail = () => { mode.value = mode.value === 'img' ? 'video' : 'none' }
</script>

<template>
  <figure class="photo">
    <span class="tape t1" /><span class="tape t2" />
    <div class="media">
      <img v-if="mode === 'img'" :src="url" :alt="name" @load="loaded = true" @error="fail" />
      <video v-else-if="mode === 'video'" :src="url" muted loop playsinline autoplay preload="metadata" @loadeddata="loaded = true" @error="fail" />
      <div v-else class="none">No preview available</div>
      <div v-if="mode !== 'none' && !loaded" class="skeleton">Loading…</div>
    </div>
    <figcaption>
      <span class="fn">{{ name }}</span>
      <span v-if="size" class="sz">{{ size }}</span>
    </figcaption>
  </figure>
</template>

<style scoped>
.photo { position: relative; margin: 0; padding: 8px 8px 6px; background: var(--cream); border: 3px solid var(--dk); border-radius: 4px; transform: rotate(1deg); box-shadow: 5px 6px 0 var(--yellow); }
.media { position: relative; height: 210px; display: grid; place-items: center; overflow: hidden; background: var(--dk); border: 2px solid var(--dk); }
img, video { max-width: 100%; max-height: 100%; object-fit: contain; display: block; }
video { width: 100%; height: 100%; }
.none, .skeleton { color: var(--cream); font-size: .8rem; letter-spacing: .06em; text-transform: uppercase; }
.skeleton { position: absolute; inset: 0; display: grid; place-items: center; background: var(--dk); animation: blink 1s steps(2) infinite; }
@keyframes blink { 50% { opacity: .65; } }
figcaption { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 7px 2px 0; }
.fn { font-family: var(--mono); font-size: .75rem; color: var(--dk); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sz { flex: none; font-size: .75rem; font-weight: 900; padding: 3px 10px; background: var(--dk); color: var(--cream); border-radius: 2px; }
.tape { position: absolute; top: -10px; width: 56px; height: 18px; background: repeating-linear-gradient(135deg, rgba(255, 255, 255, .8) 0 6px, rgba(255, 255, 255, .55) 6px 12px); z-index: 1; }
.t1 { left: 16px; transform: rotate(-12deg); }
.t2 { right: 16px; transform: rotate(10deg); }
</style>
