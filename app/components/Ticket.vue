<script setup>
defineProps({
  variant: { type: String, default: 'paper' }, // paper | lime | yellow
  tagTop: String,
  tagBig: [String, Number],
  title: String,
  sub: String,
  rows: { type: Array, default: () => [] },
  chips: { type: Array, default: () => [] },
  tilt: { type: Number, default: 0 },
  tape: { type: Boolean, default: true },
  compact: Boolean,
})
</script>

<template>
  <div class="tk" :class="[variant, { compact }]" :style="{ '--tilt': tilt + 'deg' }">
    <div class="shape">
      <div class="in" :class="{ hasTag: tagBig !== undefined }">
        <div class="main">
          <h3 v-if="title" class="t">{{ title }}</h3>
          <p v-if="sub" class="s">{{ sub }}</p>
          <slot />
        </div>
        <div v-if="rows.length" class="rows">
          <div v-for="(r, n) in rows" :key="r.k" class="kv" :class="{ alt: n % 2 }"><i v-if="r.k">{{ r.k }}</i><b>{{ r.v }}</b></div>
        </div>
        <div v-if="chips.length" class="foot">
          <span v-for="c in chips" :key="c" class="chip">{{ c }}</span>
        </div>
      </div>
    </div>
    <div v-if="tagBig !== undefined" class="dtag"><small v-if="tagTop">{{ tagTop }}</small><b>{{ tagBig }}</b></div>
    <span v-if="tape" class="tape" />
  </div>
</template>

<style scoped>
.tk { position: relative; transform: rotate(var(--tilt)); }
/* the scalloped silhouette gets an ink outline + a flat offset layer through stacked drop-shadows */
.shape {
  filter: drop-shadow(2px 0 0 var(--dk)) drop-shadow(-2px 0 0 var(--dk)) drop-shadow(0 2px 0 var(--dk)) drop-shadow(0 -2px 0 var(--dk))
          drop-shadow(5px 6px 0 var(--yellow));
}
.in {
  position: relative; display: grid; grid-template-columns: 1fr auto; gap: 4px 14px; align-items: center;
  padding: 22px 16px 10px; background: var(--cream); color: var(--dk);
  -webkit-mask: radial-gradient(circle at 11px 0, #0000 7px, #000 7.6px) 0 0 / 22px 100% repeat-x;
          mask: radial-gradient(circle at 11px 0, #0000 7px, #000 7.6px) 0 0 / 22px 100% repeat-x;
}
.in.hasTag { padding-left: 58px; }
.lime .in { background: var(--main); }
.yellow .in { background: var(--yellow); }
.compact .in { padding-top: 18px; padding-bottom: 8px; }

.t { margin: 0; font-weight: 900; font-size: 1.35rem; line-height: 1.05; letter-spacing: -.01em; text-transform: uppercase; word-break: break-all; }
.compact .t { font-size: 1.05rem; }
.s { margin: 3px 0 0; font-size: .72rem; letter-spacing: .03em; text-transform: uppercase; opacity: .8; }

.rows { display: grid; gap: 5px; }
.kv { display: flex; align-items: center; gap: 8px; justify-content: flex-end; font-size: .95rem; }
.kv i { font-style: normal; font-size: .6rem; font-weight: 900; letter-spacing: .04em; padding: 3px 7px; background: var(--main); color: var(--dk); border-radius: 2px; transform: rotate(-2deg); }
.kv.alt i { background: var(--dk); color: var(--cream); }
.lime .kv i { background: var(--cream); }
.kv b { font-weight: 900; font-variant-numeric: tabular-nums; min-width: 4.5ch; text-align: right; }
.compact .kv b { font-size: 1.2rem; }

.foot { grid-column: 1 / -1; margin-top: 6px; padding-top: 7px; border-top: 2px dashed var(--dk); display: flex; justify-content: flex-end; gap: 6px; flex-wrap: wrap; }
.chip { font-size: .6rem; font-weight: 900; letter-spacing: .05em; padding: 2px 8px; background: var(--pale); color: var(--dk); border: 1.5px solid var(--dk); border-radius: 2px; transform: rotate(-1.5deg); }
.lime .chip { background: var(--cream); }

/* date-style tag that hangs off the left edge */
.dtag {
  position: absolute; left: -8px; top: 50%; margin-top: -29px; width: 54px; height: 58px; display: grid; place-content: center; text-align: center;
  background: var(--main); border: 2.5px solid var(--dk); border-radius: 4px; transform: rotate(-6deg); color: var(--dk);
}
.lime .dtag { background: var(--cream); }
.compact .dtag { width: 44px; height: 44px; margin-top: -22px; }
.dtag small { font-size: .55rem; letter-spacing: .08em; font-weight: 900; }
.dtag b { font-size: 1.5rem; font-weight: 900; line-height: 1; }
.compact .dtag b { font-size: 1.15rem; }

.tape {
  position: absolute; top: -9px; left: 38px; width: 64px; height: 20px; transform: rotate(-5deg);
  background: repeating-linear-gradient(135deg, rgba(255, 255, 255, .7) 0 6px, rgba(255, 255, 255, .5) 6px 12px);
  border-left: 2px dotted rgba(47, 74, 28, .25); border-right: 2px dotted rgba(47, 74, 28, .25);
}
</style>
