<script setup>
defineProps({ rank: Number, total: Number, label: String })
</script>

<template>
  <div class="rr">
    <b>#{{ rank }}</b>
    <span>
      <strong>of {{ total }} uploaders</strong>
      <i>{{ label }}</i>
    </span>
  </div>
</template>

<style scoped>
.rr { display: flex; align-items: center; gap: 12px; }
.rr b {
  display: grid; place-items: center; min-width: 64px; height: 50px; padding: 0 12px; background: var(--dk); color: var(--cream);
  border-radius: 4px; font-size: 1.8rem; font-weight: 900; letter-spacing: -.02em; transform: rotate(-3deg); box-shadow: 3px 3px 0 var(--yellow);
}
.rr span { display: grid; gap: 1px; }
.rr strong { font-size: .95rem; font-weight: 900; text-transform: uppercase; letter-spacing: .02em; }
.rr i { font-style: normal; font-size: .72rem; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; opacity: .8; }
</style>
