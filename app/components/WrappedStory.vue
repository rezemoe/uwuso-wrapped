<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { bigUnit, categorize, sizeText, toBytes } from '~~/shared/utils/format'

// payload comes from the authenticated /api/wrapped call; null means "no wrapped for this visitor"
const props = defineProps({
  payload: { type: Object, default: null },
  pending: { type: Boolean, default: false },
})

const MIGRATION_URL = "https://docs.google.com/forms/d/e/1FAIpQLSevW1h9C0kTK3tcXA0N-ST2qxQyu6DFgPRXUM6-9rrdIp7UXg/viewform?usp=publish-editor"
const route = useRoute()

const SLIDE_MS = 5000

const status = computed(() => (props.pending ? 'loading' : props.payload ? 'ready' : 'missing'))

onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

const user = computed(() => props.payload.user)
const ranks = computed(() => props.payload.ranks)
const total = computed(() => props.payload.total)
const year = computed(() => props.payload?.year ?? new Date().getFullYear())

// --- themes ("other shades") ---
const THEMES = {
  lime:  { dk: '#2f4a1c', main: '#b7cf58', pale: '#e1ebae', yellow: '#f5e9a3' },
  mint:  { dk: '#14574a', main: '#5fd3aa', pale: '#c6efdf', yellow: '#f5e9a3' },
  sky:   { dk: '#12457a', main: '#7cc4f0', pale: '#d3eaf9', yellow: '#f5e9a3' },
  peach: { dk: '#6b2f2a', main: '#f4a58a', pale: '#fbdccd', yellow: '#fbeaa6' },
  lilac: { dk: '#3b2d6b', main: '#a99bf0', pale: '#dfd9fb', yellow: '#f5e9a3' },
}
const themeName = ref(THEMES[route.query.theme] ? String(route.query.theme) : 'lime')
const themeVars = computed(() => {
  const t = THEMES[themeName.value]
  return { '--dk': t.dk, '--main': t.main, '--pale': t.pale, '--yellow': t.yellow, '--cream': '#fffdf4' }
})

// --- slides ---
const idx = ref(0)
const paused = ref(false)
const slides = ['intro', 'uploads', 'rank', 'views', 'file', 'data', 'rhythm', 'peak', 'streak', 'taste', 'twin', 'recap']
const last = slides.length - 1
const slide = computed(() => slides[idx.value])
const isFinal = computed(() => status.value === 'ready' && idx.value === last)

const go = (i) => { idx.value = Math.max(0, Math.min(last, i)) }
const next = () => go(idx.value + 1)
const prev = () => go(idx.value - 1)
const onProgressEnd = () => { if (idx.value > 0 && idx.value < last) next() }

function onKey(e) {
  if (status.value !== 'ready') return
  if (e.key === 'ArrowRight') next()
  else if (e.key === 'ArrowLeft') prev()
  else if (e.key === ' ') { e.preventDefault(); paused.value = !paused.value }
}

// --- formatting + derived numbers ---
const fmt = (n) => n.toLocaleString('en-US')
const hourLabel = (h) => `${h % 12 || 12} ${h >= 12 ? 'PM' : 'AM'}`
const asDate = (s) => new Date(s.length === 10 ? s + 'T00:00:00' : s)
const shortDate = (s) => asDate(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase()

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const monthIdx = computed(() => new Date(`${user.value.busiest_month} 1, 2000`).getMonth())
const dayIdx = computed(() => DAYS.findIndex((d) => user.value.favourite_weekday.startsWith(d)))

const topPct = computed(() => Math.max(1, Math.ceil((ranks.value.uploads / total.value) * 100)))
const category = computed(() => categorize(user.value.top_mimetype))
const servicePct = computed(() => Math.round((user.value.service_uploads / user.value.uploads_count) * 100))
const activePct = computed(() => Math.min(100, Math.round((user.value.active_days / 365) * 100)))
const perDay = computed(() => (user.value.uploads_count / user.value.active_days).toFixed(1))

const chrono = computed(() => {
  const h = user.value.favourite_hour
  if (h < 5) return 'Night owl'
  if (h < 12) return 'Early bird'
  if (h < 18) return 'Afternoon grinder'
  return 'Evening regular'
})

const totalSize = computed(() => bigUnit(user.value.total_uploaded))
const biggestText = computed(() => sizeText(user.value.biggest_file_size))
const avgText = computed(() => sizeText(user.value.avg_file_size))

const DOTS = 120
const dotValue = computed(() => Math.max(1, Math.round(user.value.uploads_count / DOTS)))
const dotCount = computed(() => Math.min(DOTS, user.value.uploads_count))

// other people are only ever shown as a mask; the real names never reach this page
const maskName = (rank) => '•'.repeat(5 + (rank % 4))

const recapRows = computed(() => [
  { t: 'Uploads', v: fmt(user.value.uploads_count) },
  { t: 'Views', v: fmt(user.value.views_received) },
  { t: 'Data', v: sizeText(user.value.total_uploaded) },
  { t: 'Streak', v: user.value.longest_streak_days + ' days' },
  { t: 'Peak', v: user.value.busiest_month },
  { t: 'Mostly', v: category.value.label },
])

// --- twin: you vs the person whose stats are closest to yours (anonymous unless the server reveals the name) ---
const twinName = computed(() => props.payload?.twin?.name ?? null)
const twinRows = computed(() => {
  const m = user.value
  const t = props.payload.twin.user
  const close = (a, b) => Math.abs(a - b) / Math.max(a, b, 1) <= 0.25
  const hourGap = Math.abs(m.favourite_hour - t.favourite_hour)
  return [
    { k: 'Uploads', a: fmt(m.uploads_count), b: fmt(t.uploads_count), same: close(m.uploads_count, t.uploads_count) },
    { k: 'Views', a: fmt(m.views_received), b: fmt(t.views_received), same: close(m.views_received, t.views_received) },
    { k: 'Data', a: sizeText(m.total_uploaded), b: sizeText(t.total_uploaded), same: close(toBytes(m.total_uploaded), toBytes(t.total_uploaded)) },
    { k: 'Streak', a: m.longest_streak_days + ' d', b: t.longest_streak_days + ' d', same: close(m.longest_streak_days, t.longest_streak_days) },
    { k: 'Active', a: m.active_days + ' d', b: t.active_days + ' d', same: close(m.active_days, t.active_days) },
    { k: 'Peak month', a: m.busiest_month, b: t.busiest_month, same: m.busiest_month === t.busiest_month },
    { k: 'Fav. day', a: m.favourite_weekday, b: t.favourite_weekday, same: m.favourite_weekday === t.favourite_weekday },
    { k: 'Peak hour', a: hourLabel(m.favourite_hour), b: hourLabel(t.favourite_hour), same: Math.min(hourGap, 24 - hourGap) <= 1 },
    { k: 'Mostly', a: categorize(m.top_mimetype).label, b: categorize(t.top_mimetype).label, same: categorize(m.top_mimetype).label === categorize(t.top_mimetype).label },
  ]
})
const sharedCount = computed(() => twinRows.value.filter((r) => r.same).length)

// --- save the recap card as an image ---
const cardEl = ref(null)
const shot = ref('idle') // idle | busy | done | error
async function saveImage() {
  shot.value = 'busy'
  try {
    const { toPng } = await import('html-to-image')
    const dataUrl = await toPng(cardEl.value, { pixelRatio: 2, cacheBust: true })
    const filename = `uwu-wrapped-${year.value}-${user.value.username}.png`
    const blob = await (await fetch(dataUrl)).blob()
    const file = new File([blob], filename, { type: 'image/png' })
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); shot.value = 'done'; return }
      catch (e) { if (e?.name === 'AbortError') { shot.value = 'idle'; return } }
    }
    const a = document.createElement('a')
    a.href = dataUrl
    a.download = filename
    a.click()
    shot.value = 'done'
  } catch {
    shot.value = 'error'
  }
}
</script>

<template>
  <div class="stage" :style="themeVars">
    <div class="phone" :class="{ wide: isFinal }">
      <div class="halftone" aria-hidden="true" />
      <span class="doodle d1" aria-hidden="true">★</span>
      <span class="doodle d2" aria-hidden="true">♡</span>
      <span class="doodle d3" aria-hidden="true">✦</span>
      <span class="doodle d4" aria-hidden="true">★</span>

      <!-- loading / not found -->
      <div v-if="status !== 'ready'" class="content">
        <template v-if="status === 'loading'">
          <p class="lede">Loading your wrapped…</p>
        </template>
        <template v-else>
          <div class="head pop" style="--d:40ms">
            <span class="pin">OOPS</span>
            <h1 class="stk xl sm">NOT<br /><em>FOUND.</em></h1>
          </div>
          <Ticket class="pop" style="--d:200ms" variant="yellow" :tilt="-0.6" title="We couldn’t find you">
            <p class="msg">Sorry, we couldn't find a wrapped for you this year.</p>
          </Ticket>
        </template>
      </div>

      <template v-else>
        <!-- progress -->
        <div v-if="idx > 0" class="progress">
          <div v-for="(s, i) in slides.slice(1)" :key="s" class="seg" @click="go(i + 1)">
            <i v-if="i + 1 < idx || idx === last" class="full" />
            <i
              v-else-if="i + 1 === idx"
              :key="idx"
              class="run"
              :class="{ paused }"
              :style="{ animationDuration: SLIDE_MS + 'ms' }"
              @animationend="onProgressEnd"
            />
          </div>
        </div>
        <button v-if="idx > 0 && idx < last" class="pause" @click="paused = !paused" :aria-label="paused ? 'Play' : 'Pause'">
          <svg v-if="!paused" viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><rect x="6" y="5" width="4" height="14" /><rect x="14" y="5" width="4" height="14" /></svg>
          <svg v-else viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M7 5l12 7-12 7z" /></svg>
        </button>

        <div v-if="idx > 0 && idx < last" class="zones">
          <button class="zone left" @click="prev" aria-label="Previous" />
          <button class="zone right" @click="next" aria-label="Next" />
        </div>

        <Transition name="slide" mode="out-in">
          <div class="content" :class="{ final: slide === 'recap' }" :key="idx">
            <!-- INTRO -->
            <template v-if="slide === 'intro'">
              <div class="head pop" style="--d:40ms">
                <span class="pin">YEARLY</span>
                <h1 class="stk xl">WRAP<br /><em>PED.</em></h1>
                <span class="year-tag">{{ year }}</span>
              </div>
              <Ticket class="pop" style="--d:200ms" :title="'Hi, ' + user.username + '!'" :sub="'your ' + year + ' on uwu.so'" :tilt="-0.8" />
              <p class="lede pop" style="--d:300ms">Your uploads, views and streaks of the year, laid out like a weekly schedule.</p>
              <div class="swatches pop" style="--d:380ms">
                <span>Other shades</span>
                <button
                  v-for="(t, name) in THEMES"
                  :key="name"
                  :class="{ on: name === themeName }"
                  :style="{ background: t.main }"
                  :aria-label="name"
                  @click="themeName = name"
                />
              </div>
              <button class="cta pop" style="--d:460ms" @click="go(1)">START →</button>
            </template>

            <!-- UPLOADS -->
            <template v-else-if="slide === 'uploads'">
              <div class="head pop" style="--d:40ms">
                <span class="pin">UPLOADS</span>
                <div class="stk num"><CountUp :value="user.uploads_count" /></div>
              </div>
              <RankRow class="pop" style="--d:160ms" :rank="ranks.uploads" :total="total" label="by files uploaded" />
              <Ticket class="pop" style="--d:240ms" :title="user.username" sub="files uploaded this year" :tilt="-0.6"
                :rows="[{ k: 'PER DAY', v: perDay }, { k: 'SINCE', v: shortDate(user.first_upload) }]"
                :chips="[fmt(user.unique_files) + ' UNIQUE', fmt(user.duplicate_uploads) + ' DUPES']" />
              <Ticket class="pop" style="--d:340ms" variant="lime" :title="'1 dot ≈ ' + fmt(dotValue) + ' uploads'" :tilt="0.7" :tape="false">
                <div class="dots"><i v-for="n in dotCount" :key="n" :style="{ animationDelay: 600 + n * 8 + 'ms' }" /></div>
              </Ticket>
            </template>

            <!-- RANK -->
            <template v-else-if="slide === 'rank'">
              <div class="head pop" style="--d:40ms">
                <span class="pin">WHERE YOU STAND</span>
                <div class="stk num">TOP {{ topPct }}%</div>
              </div>
              <div class="ranks pop" style="--d:160ms">
                <RankRow :rank="ranks.uploads" :total="total" label="for uploads" />
                <RankRow :rank="ranks.views" :total="total" label="for views" />
              </div>
              <Ticket class="pop" style="--d:260ms" title="Leaderboard" sub="by files uploaded" :tilt="0.5">
                <ol class="board">
                  <template v-for="(r, n) in payload.leaderboard" :key="n">
                    <li v-if="r.gap" class="gap" aria-hidden="true">⋯</li>
                    <li :class="{ me: r.me }">
                      <span class="rk">{{ r.rank }}</span>
                      <span class="nm">{{ r.me ? r.name : maskName(r.rank) }}</span>
                      <span class="trk"><i :style="{ width: (r.uploads / payload.leaderboard[0].uploads) * 100 + '%', animationDelay: 600 + n * 90 + 'ms' }" /></span>
                      <span class="v">{{ fmt(r.uploads) }}</span>
                    </li>
                  </template>
                </ol>
              </Ticket>
            </template>

            <!-- VIEWS -->
            <template v-else-if="slide === 'views'">
              <div class="head pop" style="--d:40ms">
                <span class="pin">VIEWS</span>
                <div class="stk num"><CountUp :value="user.views_received" /></div>
              </div>
              <RankRow class="pop" style="--d:160ms" :rank="ranks.views" :total="total" label="by views received" />
              <Ticket class="pop" style="--d:260ms" title="Eyes on you" sub="total views received" :tilt="-0.7"
                :rows="[{ k: 'PER UPLOAD', v: user.avg_views_per_upload }, { k: 'LIFETIME', v: fmt(user.lifetime_views) }]" />
            </template>

            <!-- TOP HIT + its preview -->
            <template v-else-if="slide === 'file'">
              <div class="head pop" style="--d:40ms">
                <span class="pin">TOP HIT</span>
                <div class="stk num"><CountUp :value="user.top_file_views" /></div>
                <p class="sub">views on a single file</p>
              </div>
              <RankRow class="pop" style="--d:160ms" :rank="ranks.hit" :total="total" label="by top file views" />
              <FilePreview class="pop" style="--d:260ms" :key="user.top_file_name" :name="user.top_file_name"
                :size="fmt(user.top_file_views) + ' views'" />
            </template>

            <!-- DATA -->
            <template v-else-if="slide === 'data'">
              <div class="head pop" style="--d:40ms">
                <span class="pin">DATA</span>
                <div class="stk num">
                  <CountUp :value="totalSize.num" :decimals="totalSize.decimals" /><span class="unit">{{ totalSize.unit }}</span>
                </div>
              </div>
              <RankRow class="pop" style="--d:160ms" :rank="ranks.data" :total="total" label="by data uploaded" />
              <Ticket class="pop" style="--d:260ms" :title="user.biggest_file_name" sub="your heaviest upload" :tilt="-0.6"
                :rows="[{ k: 'SIZE', v: biggestText }]" />
              <Ticket class="pop" style="--d:340ms" compact title="Average file" :tilt="0.5" :rows="[{ k: 'AVG', v: avgText }]" />
            </template>

            <!-- RHYTHM -->
            <template v-else-if="slide === 'rhythm'">
              <div class="head pop" style="--d:40ms">
                <span class="pin">RHYTHM</span>
                <div class="stk num mid">{{ chrono.toUpperCase() }}</div>
              </div>
              <Ticket class="pop" style="--d:200ms" title="Peak hour" sub="when you upload most" :tilt="0.6"
                :rows="[{ k: 'HOUR', v: hourLabel(user.favourite_hour) }, { k: 'DAY', v: user.favourite_weekday.slice(0, 3).toUpperCase() }]">
                <div class="hours"><i v-for="h in 24" :key="h" :class="{ on: h - 1 === user.favourite_hour }" /></div>
                <div class="hours-lbl"><span>12A</span><span>6A</span><span>12P</span><span>6P</span></div>
              </Ticket>
              <div class="week pop" style="--d:320ms">
                <span v-for="(d, n) in DAYS" :key="d" :class="{ on: n === dayIdx }">{{ d }}</span>
              </div>
            </template>

            <!-- PEAK -->
            <template v-else-if="slide === 'peak'">
              <div class="head pop" style="--d:40ms">
                <span class="pin">PEAK MONTH</span>
                <div class="stk num mid">{{ user.busiest_month.toUpperCase() }}</div>
              </div>
              <RankRow class="pop" style="--d:140ms" :rank="ranks.month" :total="total" label="biggest month" />
              <div class="months pop" style="--d:200ms">
                <span v-for="(m, n) in MONTHS" :key="m" :class="{ on: n === monthIdx }">{{ m }}</span>
              </div>
              <Ticket class="pop" style="--d:280ms" title="Busiest month" :sub="fmt(user.busiest_month_uploads) + ' uploads'" :tilt="-0.6"
                :rows="[{ k: 'UPLOADS', v: fmt(user.busiest_month_uploads) }]" />
              <Ticket class="pop" style="--d:360ms" variant="yellow"
                :tag-top="shortDate(user.busiest_day).split(' ')[0]" :tag-big="asDate(user.busiest_day).getDate()"
                title="Busiest day" sub="most uploads in 24 hours" :tilt="0.7"
                :rows="[{ k: 'UPLOADS', v: user.busiest_day_uploads }, { k: 'RANK', v: '#' + ranks.day }]" />
            </template>

            <!-- STREAK -->
            <template v-else-if="slide === 'streak'">
              <div class="head pop" style="--d:40ms">
                <span class="pin">STREAK</span>
                <div class="stk num"><CountUp :value="user.longest_streak_days" /><span class="unit">DAYS</span></div>
              </div>
              <RankRow class="pop" style="--d:160ms" :rank="ranks.streak" :total="total" label="longest streak" />
              <div class="cells pop" style="--d:220ms">
                <i v-for="n in user.longest_streak_days" :key="n" :style="{ animationDelay: 500 + n * 7 + 'ms' }" />
              </div>
              <Ticket class="pop" style="--d:320ms" title="Showing up" sub="days you uploaded at all" :tilt="0.6"
                :rows="[{ k: 'ACTIVE', v: user.active_days + ' d' }, { k: 'OF YEAR', v: activePct + '%' }, { k: 'RANK', v: '#' + ranks.active }]" />
            </template>

            <!-- SIGNATURE -->
            <template v-else-if="slide === 'taste'">
              <div class="head pop" style="--d:40ms">
                <span class="pin">YOU MOSTLY UPLOAD</span>
                <div class="stk num mid">{{ category.label.toUpperCase() }}</div>
              </div>
              <p class="lede pop" style="--d:160ms">{{ category.line }}</p>
              <Ticket class="pop" style="--d:260ms" title="Where from" sub="your favourite upload address" :tilt="-0.6"
                :rows="[{ k: 'DOMAIN', v: user.top_domain }]"
                :chips="['VIA SERVICE ' + servicePct + '%']">
                <div class="split"><i :style="{ width: servicePct + '%' }" /></div>
              </Ticket>
            </template>

            <!-- TWIN -->
            <template v-else-if="slide === 'twin'">
              <template v-if="payload.twin">
                <div class="head pop" style="--d:40ms">
                  <span class="pin">YOUR TWIN</span>
                  <div class="stk num"><CountUp :value="payload.twin.similarity" /><span class="unit">%</span></div>
                  <p class="sub">match</p>
                </div>
                <p class="lede pop" style="--d:160ms">
                  Out of {{ total }} uploaders, <b>{{ twinName || 'one person' }}</b> uploads the most like you.
                </p>
                <div class="common pop" style="--d:240ms">
                  <b>{{ sharedCount }}<small>/{{ twinRows.length }}</small></b>
                  <span>
                    <strong>things in common</strong>
                    <i>marked ✓ below</i>
                  </span>
                </div>
                <Ticket class="pop" style="--d:320ms" title="You vs your twin" :tilt="0.5">
                  <div class="vs">
                    <div class="vs-head"><span /><b>YOU</b><b>TWIN</b></div>
                    <div v-for="r in twinRows" :key="r.k" class="vs-row" :class="{ same: r.same }">
                      <span class="k">{{ r.k }}</span><span>{{ r.a }}</span><span>{{ r.b }}</span>
                    </div>
                  </div>
                </Ticket>
              </template>
              <template v-else>
                <div class="head pop" style="--d:40ms">
                  <span class="pin">YOUR TWIN</span>
                  <h2 class="stk xl sm">ONE OF<br /><em>A KIND.</em></h2>
                </div>
                <Ticket class="pop" style="--d:200ms" variant="yellow" title="No twin for you" :tilt="-0.6">
                  <p class="msg">
                    Everyone got matched with exactly one twin, and nobody can share one. With {{ total }} uploaders
                    that leaves one person over, and nobody else came close enough to be yours. That's you.
                  </p>
                </Ticket>
              </template>
            </template>

            <!-- FINAL: card to share + thank-you + migration -->
            <template v-else>
              <div class="final-grid">
                <div class="left">
                  <div ref="cardEl" class="share">
                    <div class="share-halftone" aria-hidden="true" />
                    <header class="share-head">
                      <div class="who">
                        <span class="pin">WRAPPED</span>
                        <div class="stk yr">{{ year }}</div>
                        <div class="stk name">{{ user.username }}</div>
                      </div>
                      <div class="myrank">
                        <small>RANK</small>
                        <b>#{{ ranks.uploads }}</b>
                        <span>of {{ total }} uploaders</span>
                      </div>
                    </header>
                    <div class="list">
                      <Ticket v-for="(r, n) in recapRows" :key="r.t" compact :tape="n % 3 === 0"
                        :variant="n === 5 ? 'yellow' : n === 2 ? 'lime' : 'paper'"
                        :title="r.t" :rows="[{ k: '', v: r.v }]" :tilt="n % 2 ? 0.4 : -0.4" />
                    </div>
                  </div>

                  <div class="shot">
                    <button class="cta" :disabled="shot === 'busy'" @click="saveImage">
                      {{ shot === 'busy' ? 'SAVING…' : 'SAVE AS IMAGE' }}
                    </button>
                  </div>
                </div>

                <aside class="right">
                  <Ticket class="pop" style="--d:150ms" title="Thank you for sticking with me!" :tilt="0.5">
                    <p class="msg">
                      The fact that someone is still using this service keeps me going, thank you. Hope to see more of you in {{ year + 1 }}!
                    </p>
                  </Ticket>

                  <Ticket class="pop" style="--d:280ms" variant="yellow" title="Heads up: we're upgrading soon" :tilt="-0.5">
                    <p class="msg">
                      uwu.so is getting a full rebuild behind the scenes, clearing out years of old, patched-up code.
                      It makes the service easier to keep running and improve, but two things you use will change:
                    </p>
                    <ul class="pts">
                      <li><b>Your access key stops working.</b> You'll need to request a new one.</li>
                      <li><b>The upload URL changes.</b> Whatever you use to upload will need the new address.</li>
                    </ul>
                    <p class="msg">
                      Fill in the short survey and we'll get your account ready ahead of time. We'll then email you
                      what to do before the switch, so your uploads keep working without a gap.
                    </p>
                    <a class="cta apply" :class="{ off: !MIGRATION_URL }" :href="MIGRATION_URL || undefined" target="_blank" rel="noopener">
                      OPEN THE SURVEY →
                    </a>
                  </Ticket>

                  <button class="ghost" @click="go(1)">↺ REPLAY</button>
                </aside>
              </div>
            </template>
          </div>
        </Transition>
      </template>
    </div>
  </div>
</template>

<style scoped>
.stage {
  position: fixed; inset: 0; display: grid; place-items: center; color: var(--dk);
  background:
    radial-gradient(circle, rgba(255, 255, 255, .55) 2px, transparent 2.6px) 0 0 / 14px 14px,
    linear-gradient(180deg, var(--pale), #f6f8e2);
}
.stage::before, .stage::after { content: ''; position: absolute; left: 0; right: 0; height: 0; border-top: 3px dashed var(--main); opacity: .8; }
.stage::before { top: 16px; } .stage::after { bottom: 16px; }

.phone {
  position: relative; overflow: hidden; isolation: isolate; background: var(--main);
  width: min(100vw, 480px); height: min(100dvh, 880px);
  border: 3px solid var(--dk); box-shadow: 8px 9px 0 color-mix(in srgb, var(--dk) 22%, transparent);
  transition: width .6s cubic-bezier(.2, .8, .2, 1);
}
.phone.wide { width: min(100vw, 1020px); }
@media (max-width: 500px) { .phone, .phone.wide { width: 100vw; height: 100dvh; border: 0; box-shadow: none; } }

.halftone {
  position: absolute; inset: 0; z-index: -2; pointer-events: none;
  background: radial-gradient(circle, rgba(255, 255, 255, .6) 1.6px, transparent 2.1px) 0 0 / 9px 9px;
  -webkit-mask-image: linear-gradient(215deg, #000, transparent 38%); mask-image: linear-gradient(215deg, #000, transparent 38%);
}

.doodle { position: absolute; z-index: -1; font-size: 1.6rem; line-height: 1; color: var(--cream); -webkit-text-stroke: 1.5px var(--dk); pointer-events: none; animation: twinkle 3.4s ease-in-out infinite; }
.d1 { top: 92px; left: 14px; } .d2 { top: 140px; right: 18px; font-size: 1.3rem; animation-delay: -1s; }
.d3 { bottom: 82px; left: 20px; font-size: 1.2rem; animation-delay: -2s; } .d4 { bottom: 120px; right: 16px; animation-delay: -.6s; }
@keyframes twinkle { 50% { transform: scale(.78) rotate(14deg); } }

.progress { position: absolute; top: 12px; left: 16px; right: 16px; display: flex; gap: 4px; z-index: 5; }
.seg { flex: 1; height: 6px; background: var(--cream); border: 2px solid var(--dk); border-radius: 2px; overflow: hidden; cursor: pointer; }
.seg i { display: block; height: 100%; background: var(--dk); }
.seg i.run { width: 0; animation: fill linear forwards; }
.seg i.run.paused { animation-play-state: paused; }
.seg i.full { width: 100%; }
@keyframes fill { to { width: 100%; } }
.pause { position: absolute; top: 28px; right: 16px; z-index: 6; width: 32px; height: 32px; display: grid; place-items: center; background: var(--cream); color: var(--dk); border: 2.5px solid var(--dk); border-radius: 50%; cursor: pointer; }

.zones { position: absolute; inset: 0; z-index: 1; display: flex; }
.zone { border: 0; background: transparent; cursor: pointer; height: 100%; }
.zone.left { width: 30%; } .zone.right { width: 70%; }

.content { position: absolute; inset: 0; z-index: 2; pointer-events: none; padding: 76px 26px 34px; display: flex; flex-direction: column; justify-content: center; gap: 18px; }
.content :is(button, a, .swatches) { pointer-events: auto; }
.content.final { pointer-events: auto; overflow-y: auto; justify-content: flex-start; padding: 56px 28px 28px; }

.pop { opacity: 0; transform: translateY(16px); animation: pop .5s cubic-bezier(.34, 1.4, .64, 1) forwards; animation-delay: var(--d, 0ms); }
@keyframes pop { to { opacity: 1; transform: none; } }
.slide-enter-active { transition: opacity .2s; }
.slide-leave-active { transition: opacity .12s; }
.slide-enter-from, .slide-leave-to { opacity: 0; }

/* hero: chunky outlined sticker lettering */
.head { position: relative; display: grid; gap: 6px; padding-top: 14px; }
.pin {
  position: absolute; top: -2px; left: 4px; z-index: 2; padding: 3px 10px; background: var(--cream); color: var(--dk);
  border: 2.5px solid var(--dk); border-radius: 3px; font-size: .7rem; font-weight: 900; letter-spacing: .08em; transform: rotate(-3deg); white-space: nowrap;
}
.pin::before { content: ''; position: absolute; top: -6px; left: 50%; width: 8px; height: 8px; margin-left: -4px; background: var(--dk); border-radius: 50%; }
.stk {
  margin: 0; font-weight: 900; text-transform: uppercase; line-height: .9; letter-spacing: -.035em;
  color: var(--dk); -webkit-text-stroke: .16em var(--cream); paint-order: stroke fill;
  filter: drop-shadow(.045em .06em 0 var(--dk));
}
.stk em { font-style: normal; color: var(--main); }
.stk.num { font-size: clamp(4rem, 21vw, 6rem); font-variant-numeric: tabular-nums; padding-top: 10px; }
.stk.num.mid { font-size: clamp(2.2rem, 10.5vw, 3.2rem); line-height: 1.02; word-break: break-word; }
.stk.xl { font-size: clamp(4.4rem, 24vw, 6.8rem); }
.stk.xl.sm { font-size: clamp(3.4rem, 17vw, 4.8rem); }
.unit { font-size: .38em; margin-left: .25em; letter-spacing: 0; }
.sub { margin: 2px 0 0; font-size: .8rem; font-weight: 900; letter-spacing: .06em; text-transform: uppercase; }
.year-tag { position: absolute; right: 6px; bottom: 12px; padding: 6px 14px; background: var(--dk); color: var(--cream); font-weight: 900; font-size: 1.3rem; border-radius: 3px; transform: rotate(5deg); box-shadow: 3px 3px 0 var(--yellow); }
.lede { margin: 0; font-size: 1.02rem; line-height: 1.45; font-weight: 700; max-width: 32ch; }
.msg { margin: 6px 0 0; font-size: .86rem; line-height: 1.5; font-weight: 500; }
.msg b { font-weight: 900; }
.ranks { display: grid; gap: 10px; }

.swatches { display: flex; align-items: center; gap: 8px; }
.swatches span { font-size: .7rem; font-weight: 900; letter-spacing: .08em; text-transform: uppercase; margin-right: 4px; }
.swatches button { width: 26px; height: 26px; border: 2.5px solid var(--dk); border-radius: 4px; cursor: pointer; transform: rotate(-4deg); }
.swatches button.on { outline: 3px solid var(--cream); outline-offset: 1px; transform: rotate(-4deg) scale(1.1); }
.cta { display: inline-block; align-self: flex-start; border: 3px solid var(--dk); background: var(--dk); color: var(--cream); font-weight: 900; font-size: 1rem; letter-spacing: .06em; padding: 12px 24px; border-radius: 4px; cursor: pointer; box-shadow: 4px 4px 0 var(--yellow); transition: transform .12s, box-shadow .12s; text-decoration: none; }
.cta:hover { transform: translate(-2px, -2px); box-shadow: 6px 6px 0 var(--yellow); }
.cta:active { transform: translate(3px, 3px); box-shadow: 1px 1px 0 var(--yellow); }
.cta:disabled { opacity: .7; cursor: progress; }
.cta.apply { margin-top: 12px; box-shadow: 4px 4px 0 var(--main); font-size: .9rem; }
.cta.apply.off { opacity: .55; pointer-events: none; }
.ghost { align-self: flex-start; border: 3px solid var(--dk); background: var(--cream); color: var(--dk); font-weight: 900; letter-spacing: .06em; padding: 10px 18px; border-radius: 4px; cursor: pointer; }

/* in-ticket content */
.dots { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 8px; }
.dots i { width: 9px; height: 9px; border-radius: 50%; background: var(--dk); opacity: 0; animation: dot .3s cubic-bezier(.34, 1.56, .64, 1) forwards; }
@keyframes dot { from { opacity: 0; transform: scale(0); } to { opacity: 1; transform: none; } }

.board { list-style: none; margin: 10px 0 0; padding: 0; display: grid; gap: 5px; }
.board li { display: grid; grid-template-columns: 18px minmax(0, 1.5fr) minmax(0, 1fr) auto; gap: 8px; align-items: center; padding: 4px 6px; font-size: .78rem; border-radius: 3px; }
.board li.me { background: var(--yellow); outline: 2px solid var(--dk); }
.board li.gap { display: block; text-align: center; line-height: .6; letter-spacing: .3em; padding: 0; }
.rk { font-weight: 900; }
.nm { font-weight: 900; text-transform: uppercase; line-height: 1.1; word-break: break-word; } /* wraps instead of cutting off */
.board li:not(.me) .nm { letter-spacing: .12em; opacity: .55; }
.trk { height: 8px; background: var(--pale); border: 1.5px solid var(--dk); border-radius: 2px; overflow: hidden; }
.trk i { display: block; height: 100%; background: var(--dk); transform-origin: left; animation: grow .7s cubic-bezier(.2, .8, .2, 1) backwards; }
@keyframes grow { from { transform: scaleX(0); } }
.v { text-align: right; font-size: .72rem; font-variant-numeric: tabular-nums; }

.hours { display: grid; grid-template-columns: repeat(24, 1fr); gap: 2px; margin-top: 10px; }
.hours i { height: 16px; background: var(--pale); border: 1.5px solid var(--dk); border-radius: 2px; }
.hours i.on { background: var(--dk); height: 24px; align-self: end; }
.hours-lbl { display: flex; justify-content: space-between; font-size: .6rem; font-weight: 900; margin-top: 3px; letter-spacing: .06em; }

.split { height: 12px; margin-top: 10px; background: var(--pale); border: 2px solid var(--dk); border-radius: 3px; overflow: hidden; }
.split i { display: block; height: 100%; background: var(--dk); transform-origin: left; animation: grow .9s .6s cubic-bezier(.2, .8, .2, 1) backwards; }

.week, .months { display: flex; gap: 5px; }
.week span, .months span { flex: 1; text-align: center; padding: 7px 0; font-size: .7rem; font-weight: 900; letter-spacing: .04em; text-transform: uppercase; background: var(--cream); border: 2.5px solid var(--dk); border-radius: 3px; transform: rotate(-1.5deg); }
.week span:nth-child(even), .months span:nth-child(even) { transform: rotate(1.5deg); }
.months { flex-wrap: wrap; }
.months span { flex: 0 0 calc(25% - 4px); }
.week span.on, .months span.on { background: var(--dk); color: var(--cream); box-shadow: 3px 3px 0 var(--yellow); }
.cells { display: flex; flex-wrap: wrap; gap: 3px; }
.cells i { width: 11px; height: 11px; background: var(--cream); border: 2px solid var(--dk); border-radius: 2px; opacity: 0; animation: dot .3s cubic-bezier(.34, 1.56, .64, 1) forwards; }

/* twin comparison */
.common { display: flex; align-items: center; gap: 12px; }
.common b {
  display: flex; align-items: baseline; gap: 2px; padding: 6px 14px 7px; background: var(--dk); color: var(--cream);
  border-radius: 4px; font-size: 2.2rem; line-height: 1; font-weight: 900; letter-spacing: -.03em;
  transform: rotate(-3deg); box-shadow: 3px 3px 0 var(--yellow); font-variant-numeric: tabular-nums;
}
.common b small { font-size: 1.05rem; font-weight: 700; letter-spacing: 0; opacity: .75; }
.common span { display: grid; gap: 1px; }
.common strong { font-size: .95rem; font-weight: 900; text-transform: uppercase; letter-spacing: .02em; }
.common i { font-style: normal; font-size: .72rem; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; opacity: .8; }
.vs { display: grid; gap: 4px; margin-top: 8px; }
.vs-head, .vs-row { display: grid; grid-template-columns: 1.15fr 1fr 1fr; gap: 8px; align-items: center; padding: 4px 6px; font-size: .78rem; }
.vs-head b { font-size: .62rem; letter-spacing: .12em; text-align: right; }
.vs-row span:nth-child(n + 2) { font-weight: 700; text-align: right; }
.vs-row .k { font-weight: 900; text-transform: uppercase; font-size: .66rem; letter-spacing: .05em; }
.vs-row.same { background: var(--yellow); outline: 2px solid var(--dk); border-radius: 3px; }
.vs-row.same .k::after { content: ' ✓'; }

/* final slide */
.final-grid { display: grid; grid-template-columns: 420px 1fr; gap: 32px; align-items: start; width: 100%; max-width: 940px; margin: 0 auto; }
.left { display: grid; gap: 14px; justify-items: stretch; }
.right { display: grid; gap: 22px; padding-top: 18px; }

.share { position: relative; overflow: hidden; isolation: isolate; background: var(--main); border: 3px solid var(--dk); padding: 24px 20px 22px; display: grid; gap: 18px; }
.share-halftone { position: absolute; inset: 0; z-index: -1; background: radial-gradient(circle, rgba(255, 255, 255, .6) 1.6px, transparent 2.1px) 0 0 / 9px 9px; -webkit-mask-image: linear-gradient(215deg, #000, transparent 40%); mask-image: linear-gradient(215deg, #000, transparent 40%); }
.share-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 10px; }
.who { position: relative; padding-top: 18px; display: grid; gap: 8px; min-width: 0; }
.who .pin { top: 0; }
.stk.yr { font-size: 4.6rem; }
.stk.name { font-size: 1.7rem; line-height: 1.05; letter-spacing: -.02em; word-break: break-word; }
.myrank { flex: none; text-align: center; padding: 8px 14px 9px; background: var(--dk); color: var(--cream); border-radius: 4px; transform: rotate(3deg); box-shadow: 3px 3px 0 var(--yellow); }
.myrank small { display: block; font-size: .6rem; letter-spacing: .14em; font-weight: 900; opacity: .85; }
.myrank b { display: block; font-size: 2.4rem; line-height: 1; font-weight: 900; letter-spacing: -.03em; }
.myrank span { display: block; font-size: .6rem; letter-spacing: .06em; text-transform: uppercase; font-weight: 700; }
.list { display: grid; gap: 13px; }

.shot { display: grid; gap: 8px; justify-items: start; }
.shot-msg { margin: 0; font-size: .8rem; font-weight: 700; line-height: 1.4; }
.pts { margin: 8px 0 0; padding-left: 18px; font-size: .84rem; line-height: 1.45; font-weight: 500; display: grid; gap: 4px; }
.pts b { font-weight: 900; }

@media (max-width: 860px) {
  .phone.wide { width: min(100vw, 480px); }
  .final-grid { grid-template-columns: 1fr; gap: 26px; }
  .right { padding-top: 0; }
  .content.final { padding-left: 20px; padding-right: 20px; }
}
@media (max-width: 500px) { .phone.wide { width: 100vw; } }
</style>
