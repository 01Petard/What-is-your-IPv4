<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

const API_BASE = '/api/ip'

const info = ref(null)
const target = ref('')
const input = ref('')
const loading = ref(false)
const error = ref('')
const copied = ref(false)
const matrixEl = ref(null)

let matrixCleanup = () => {}
let copyTimer = 0

const text = (value) => (value === null || value === undefined || value === '' ? '-' : String(value))
const pair = (name, code) => [name, code].filter(Boolean).join(' ')

const sections = computed(() => {
  const data = info.value
  if (!data) return []

  const flag = data.flag ?? {}
  const conn = data.connection ?? {}
  const tz = data.timezone ?? {}
  const borders = (data.borders ?? '').split(',').filter(Boolean)
  const flagSrc = data.country_code
    ? `https://flagcdn.com/${String(data.country_code).toLowerCase()}.svg`
    : (flag.img ?? '')

  return [
    {
      title: '01 // SIGNAL',
      items: [
        { label: 'IP', value: text(data.ip), ip: true },
        { label: 'Type', value: text(data.type) }
      ]
    },
    {
      title: '02 // GEO',
      items: [
        { label: 'Continent', value: text(pair(data.continent, data.continent_code)) },
        { label: 'Country', value: text(pair(data.country, data.country_code)), href: flagSrc, image: flagSrc },
        { label: 'Region', value: text(pair(data.region, data.region_code)) },
        { label: 'City', value: text(data.city) },
        { label: 'Latitude', value: text(data.latitude) },
        { label: 'Longitude', value: text(data.longitude) },
        { label: 'Postal', value: text(data.postal) }
      ]
    },
    {
      title: '03 // NATION',
      items: [
        { label: 'Is EU', value: text(data.is_eu) },
        { label: 'Calling Code', value: data.calling_code ? `+${data.calling_code}` : '-' },
        { label: 'Capital', value: text(data.capital) },
        { label: 'Borders', value: text(data.borders), chips: borders, wide: true }
      ]
    },
    {
      title: '04 // CARRIER',
      items: [
        { label: 'ASN', value: conn.asn ? `AS${conn.asn}` : '-' },
        { label: 'Domain', value: text(conn.domain) },
        { label: 'Org', value: text(conn.org), wide: true },
        { label: 'ISP', value: text(conn.isp), wide: true }
      ]
    },
    {
      title: '05 // CHRONO',
      items: [
        { label: 'ID', value: text(tz.id) },
        { label: 'Abbr', value: text(tz.abbr) },
        { label: 'UTC', value: text(tz.utc) },
        { label: 'Offset', value: text(tz.offset) },
        { label: 'Is DST', value: text(tz.is_dst) }
      ]
    }
  ]
})

const command = computed(() => `curl -sS "https://ipwho.is/${target.value}" | jq .`)

const GLYPHS = '01#$%&@*+=<>/\\'
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function decrypt(el, finalText) {
  cancelAnimationFrame(el.dataset.frameId || 0)

  if (calm()) {
    el.textContent = finalText
    return
  }

  const start = performance.now()
  const duration = Math.min(700, 160 + finalText.length * 16)

  const tick = (now) => {
    const progress = Math.min(1, (now - start) / duration)
    const settled = Math.floor(progress * finalText.length)
    let output = finalText.slice(0, settled)

    for (let i = settled; i < finalText.length; i++) {
      output += GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
    }

    el.textContent = output
    if (progress < 1) {
      el.dataset.frameId = requestAnimationFrame(tick)
    }
  }

  el.dataset.frameId = requestAnimationFrame(tick)
}

const vDecrypt = {
  mounted(el, binding) {
    decrypt(el, String(binding.value ?? ''))
  },
  updated(el, binding) {
    if (binding.value !== binding.oldValue) decrypt(el, String(binding.value ?? ''))
  },
  unmounted(el) {
    cancelAnimationFrame(el.dataset.frameId || 0)
  }
}

async function query(ip = '') {
  loading.value = true
  error.value = ''

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 10000)

    try {
      const endpoint = ip ? `${API_BASE}?ip=${encodeURIComponent(ip)}` : API_BASE
      const response = await fetch(endpoint, { cache: 'no-store', signal: controller.signal })
      const raw = await response.text()

      let data
      try {
        data = JSON.parse(raw)
      } catch {
        throw new Error(`upstream returned HTTP ${response.status}`)
      }

      if (!response.ok || data.success === false) {
        throw new Error(data?.message || `HTTP ${response.status}`)
      }
      info.value = data
      target.value = ip
    } finally {
      clearTimeout(timer)
    }
  } catch (err) {
    info.value = null
    error.value = err.name === 'AbortError' ? 'Signal lost: query timed out. Check your connection and retry.' : `Signal lost: ${err.message}`
  } finally {
    loading.value = false
  }
}

function submit() {
  query(input.value.trim())
}

async function copy() {
  try {
    await navigator.clipboard.writeText(command.value)
  } catch {
    const textarea = document.createElement('textarea')
    textarea.value = command.value
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    document.execCommand('copy')
    document.body.removeChild(textarea)
  }

  copied.value = true
  clearTimeout(copyTimer)
  copyTimer = setTimeout(() => (copied.value = false), 1500)
}

function startMatrix() {
  const canvas = matrixEl.value
  const ctx = canvas?.getContext('2d')
  if (!ctx || calm()) return () => {}

  const chars =
    '01アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%^&*()_+-=[]{}|;:,.<>?'
  const fontSize = 16
  let drops = []
  let frameId = 0
  let last = 0

  function resize() {
    canvas.width = window.innerWidth
    canvas.height = window.innerHeight
    drops = Array.from({ length: Math.floor(canvas.width / fontSize) }, () => Math.random() * -100)
  }

  function frame(time) {
    frameId = requestAnimationFrame(frame)
    if (time - last < 35) return
    last = time

    ctx.fillStyle = 'rgba(0, 0, 0, 0.02)'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.font = `${fontSize}px monospace`

    for (let i = 0; i < drops.length; i++) {
      const char = chars[Math.floor(Math.random() * chars.length)]
      const x = i * fontSize
      const y = drops[i] * fontSize
      const progress = Math.max(0, Math.min(1, y / canvas.height))
      const opacity = Math.min(1, progress * 1.5)

      if (progress < 0.2) {
        ctx.fillStyle = `rgba(0, 150, 50, ${opacity * 0.8})`
      } else if (progress < 0.6) {
        ctx.fillStyle = `rgba(0, 200, 70, ${opacity * 0.95})`
      } else {
        ctx.fillStyle = `rgba(0, 255, 120, ${opacity})`
      }

      ctx.fillText(char, x, y)

      if (y > canvas.height && Math.random() > 0.975) drops[i] = 0
      drops[i]++
    }
  }

  resize()
  window.addEventListener('resize', resize)
  frameId = requestAnimationFrame(frame)

  return () => {
    window.removeEventListener('resize', resize)
    cancelAnimationFrame(frameId)
  }
}

onMounted(() => {
  matrixCleanup = startMatrix()
  query()
})

onBeforeUnmount(() => {
  matrixCleanup()
  clearTimeout(copyTimer)
})
</script>

<template>
  <div class="shell">
    <canvas ref="matrixEl" class="matrix" aria-hidden="true"></canvas>

    <main class="panel">
      <header class="panel__header">
        <h1>What's Your IP</h1>
        <p class="panel__tagline">&gt; tracing your digital footprint<span class="blink">▌</span></p>
      </header>

      <form class="query" @submit.prevent="submit">
        <span class="label">Trace</span>
        <input
          v-model="input"
          type="text"
          placeholder="Enter an IP to trace, leave blank for your own"
          autocomplete="off"
          spellcheck="false"
          @keydown.enter.prevent="submit"
        />
        <button type="submit" :disabled="loading">Trace</button>
      </form>

      <p v-if="loading" class="status">Establishing signal...</p>
      <p v-else-if="error" class="status status--error">{{ error }}</p>

      <section v-for="section in sections" :key="section.title" class="section">
        <h2 class="section__title">[ {{ section.title }} ]</h2>
        <dl class="items">
          <div
            v-for="item in section.items"
            :key="item.label"
            class="item"
            :class="{ 'item--wide': item.wide, 'item--ip': item.ip }"
          >
            <dt class="label">{{ item.label }}</dt>
            <dd class="value">
              <span v-if="item.chips" class="chips">
                <span v-for="chip in item.chips" :key="chip" class="chip">{{ chip }}</span>
              </span>
              <template v-else>
                <a v-if="item.href" :href="item.href" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center"><img v-if="item.image" class="flag" :src="item.image" alt="" width="20" height="14" style="display:block;flex:none;margin-right:12px;object-fit:contain;background:#000;border:1px solid var(--green-dark)" /><span style="text-decoration:underline dotted;text-underline-offset:4px">{{ item.value }}</span></a>
                <span v-else v-decrypt="item.value"></span>
              </template>
            </dd>
          </div>
        </dl>
      </section>

      <div class="row row--command" @click="copy">
        <span class="label">Command</span>
        <span class="value">{{ command }}</span>
        <span class="copied" :class="{ 'copied--show': copied }">Copied</span>
      </div>

      <footer class="panel__footer">
        <span>// every connection leaves a trace</span>
        <a href="https://ipwhois.io/documentation" target="_blank" rel="noopener noreferrer">data · ipwho.is</a>
      </footer>
    </main>
  </div>
</template>

<style scoped>
.shell {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 100vh;
  padding: 20px;
}

.matrix {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0.8;
  pointer-events: none;
  z-index: 0;
}

.panel {
  position: relative;
  z-index: 1;
  width: min(1080px, 100%);
  padding: 36px 40px;
  background: rgba(0, 0, 0, 0.85);
  border: 1px solid var(--green-dim);
  box-shadow: 0 0 24px rgba(0, 255, 65, 0.12), inset 0 0 24px rgba(0, 255, 65, 0.03);
}

.panel__header {
  margin-bottom: 24px;
  text-align: center;
}

.panel__header h1 {
  margin: 0;
  font-size: 26px;
  font-weight: 400;
  letter-spacing: 2px;
  color: var(--green);
  text-shadow: 0 0 10px rgba(0, 255, 65, 0.3);
}

.panel__header::after {
  content: '';
  display: block;
  width: 100px;
  height: 1px;
  margin: 14px auto 0;
  background: linear-gradient(90deg, transparent, var(--green), transparent);
}

.panel__tagline {
  margin: 12px 0 0;
  font-size: 12px;
  letter-spacing: 1px;
  color: var(--green-dark);
}

.blink {
  margin-left: 2px;
  animation: blink 1s steps(1) infinite;
}

@keyframes blink {
  50% {
    opacity: 0;
  }
}

.label {
  flex: none;
  min-width: 96px;
  font-size: 12px;
  letter-spacing: 1px;
  text-transform: uppercase;
  color: var(--green-dim);
}

.value {
  min-width: 0;
  margin: 0;
  color: var(--green);
  word-break: break-all;
}

.value a {
  display: inline-flex;
  align-items: center;
  color: var(--green);
}

.value a span {
  text-decoration: underline dotted;
  text-underline-offset: 4px;
}

.query,
.row {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 12px;
  border-left: 3px solid var(--green-dim);
  background: rgba(0, 255, 65, 0.03);
}

.query input {
  flex: 1;
  min-width: 0;
  padding: 4px 0;
  border: 0;
  border-bottom: 1px solid var(--green-dark);
  outline: 0;
  background: transparent;
  color: var(--green);
  font: inherit;
  caret-color: var(--green);
}

.query input::placeholder {
  color: var(--green-dark);
}

.query input:focus {
  border-bottom-color: var(--green);
}

.query button {
  flex: none;
  padding: 4px 14px;
  border: 1px solid var(--green-dim);
  background: transparent;
  color: var(--green);
  font: inherit;
  cursor: pointer;
}

.query button:hover:not(:disabled) {
  background: var(--green);
  color: #000;
}

.query button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.status {
  margin: 16px 0 0;
  padding: 10px 12px;
  border-left: 3px solid var(--green-dark);
  background: rgba(0, 255, 65, 0.03);
  color: var(--green-dim);
  font-size: 13px;
}

.status--error {
  border-left-color: var(--green);
  background: rgba(0, 255, 65, 0.07);
  color: var(--green);
}

.section {
  margin-top: 18px;
}

.section__title {
  margin: 0 0 8px;
  font-size: 12px;
  font-weight: 400;
  letter-spacing: 2px;
  color: var(--green-dim);
}

.items {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
}

.item {
  display: flex;
  align-items: baseline;
  gap: 12px;
  padding: 8px 10px;
  border-left: 2px solid var(--green-dark);
  background: rgba(0, 255, 65, 0.03);
  transition: background 0.2s ease, border-color 0.2s ease;
}

.item:hover {
  border-left-color: var(--green);
  background: rgba(0, 255, 65, 0.07);
}

.item--wide {
  grid-column: 1 / -1;
}

.item--ip {
  grid-column: 1 / -1;
  align-items: center;
  border-left-color: var(--green);
}

.item--ip .value {
  font-size: 22px;
  letter-spacing: 1px;
  text-shadow: 0 0 10px rgba(0, 255, 65, 0.35);
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.chip {
  padding: 1px 6px;
  border: 1px solid var(--green-dark);
  font-size: 11px;
}

.flag {
  width: 20px;
  height: 14px;
  flex: none;
  margin-right: 12px;
  object-fit: contain;
  background: #000;
  border: 1px solid var(--green-dark);
}

.row--command {
  position: relative;
  margin-top: 18px;
  cursor: pointer;
  transition: background 0.2s ease;
}

.row--command:hover {
  background: rgba(0, 255, 65, 0.08);
}

.copied {
  position: absolute;
  right: 10px;
  top: 50%;
  transform: translateY(-50%);
  padding: 2px 8px;
  border: 1px solid var(--green);
  background: rgba(0, 0, 0, 0.85);
  color: var(--green);
  font-size: 12px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease;
}

.copied--show {
  opacity: 1;
}

.panel__footer {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-top: 20px;
  font-size: 12px;
  letter-spacing: 1px;
  color: var(--green-dark);
}

.panel__footer a {
  color: var(--green-dark);
  text-decoration: none;
}

.panel__footer a:hover {
  color: var(--green);
}

@media (max-width: 900px) {
  .items {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 600px) {
  .panel {
    padding: 24px 20px;
  }

  .panel__header h1 {
    font-size: 22px;
  }

  .items {
    grid-template-columns: 1fr;
  }

  .label {
    min-width: 84px;
  }

  .panel__footer {
    flex-direction: column;
    align-items: center;
  }
}
</style>
