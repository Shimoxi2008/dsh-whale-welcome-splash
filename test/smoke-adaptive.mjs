import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// 1. Static safety audit: strictly forbid forced fullscreen APIs across all lib/ files
const forbiddenPatterns = [
  /requestFullscreen/i,
  /webkitRequestFullscreen/i,
  /mozRequestFullScreen/i,
  /msRequestFullscreen/i,
  /window\.resizeTo/i,
  /window\.moveTo/i
]

for (const file of ['lib/index.js', 'lib/client.js', 'lib/splash.js', 'lib/splash.css']) {
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8')
  for (const pat of forbiddenPatterns) {
    assert.equal(pat.test(src), false, `${file} must NOT contain forced fullscreen/resize call (${pat})`)
  }
}

const cssSrc = fs.readFileSync(path.join(ROOT, 'lib/splash.css'), 'utf8')
assert.equal(cssSrc.includes('env(titlebar-area-height'), true, 'splash.css must respect Windows titlebar-area-height')
assert.equal(cssSrc.includes('-webkit-app-region: no-drag'), true, 'splash.css must mark no-drag')

const splashFileSrc = fs.readFileSync(path.join(ROOT, 'lib/splash.js'), 'utf8')
assert.equal(splashFileSrc.includes('data-window-drag-exclude'), true, 'splash.js must set data-window-drag-exclude')

// 2. Load real lib/splash.js into isolated sandbox to verify adaptive math across host sizes
const splashSrc = fs.readFileSync(path.join(ROOT, 'lib/splash.js'), 'utf8')
const sandbox = {
  window: { __DSH_WHALE_SPLASH_MANUAL_ONLY__: true },
  globalThis: null,
  performance: { now: () => 0 }
}
sandbox.globalThis = sandbox.window
vm.createContext(sandbox)
vm.runInContext(splashSrc, sandbox)

const api = sandbox.window.__DSH_WHALE_SPLASH_API__
assert.ok(api && typeof api.computeAdaptiveMetrics === 'function')

const viewports = [
  [320, 240],    // tiny embedded panel
  [480, 800],    // portrait side-snapped host window
  [640, 480],    // compact square-ish window
  [900, 600],    // medium desktop window
  [1280, 760],   // standard desktop window
  [1440, 900],   // large laptop
  [2560, 700]    // ultra-wide short window
]

const texts = [
  'Welcome Graphene',
  'Welcome 石墨烯',
  'DeepSeek Harness Adaptive Startup Splash Greeting',
  'AI'
]

const fontSizes = [40, 64, 96, 128, 160]

let checks = 0
for (const [w, h] of viewports) {
  for (const text of texts) {
    for (const fontSize of fontSizes) {
      const m = api.computeAdaptiveMetrics(w, h, { text, font: 'cursive-vector', fontSize })

      // Zero horizontal / vertical clipping of text bounding box
      assert.ok(m.vectorBox.minX >= 0, `text clipped left on ${w}x${h} fs=${fontSize} (${m.vectorBox.minX})`)
      assert.ok(m.vectorBox.maxX <= w, `text clipped right on ${w}x${h} fs=${fontSize} (${m.vectorBox.maxX} > ${w})`)
      assert.ok(m.vectorBox.minY >= 0, `text clipped top on ${w}x${h} fs=${fontSize} (${m.vectorBox.minY})`)
      assert.ok(m.vectorBox.maxY <= h, `text clipped bottom on ${w}x${h} fs=${fontSize} (${m.vectorBox.maxY} > ${h})`)

      // Zero clipping of DeepSeek whale logo
      assert.ok(m.whaleBox.minX >= 0, `whale clipped left on ${w}x${h}`)
      assert.ok(m.whaleBox.maxX <= w, `whale clipped right on ${w}x${h}`)
      assert.ok(m.whaleBox.minY >= 0, `whale clipped top on ${w}x${h}`)
      assert.ok(m.whaleBox.maxY <= h, `whale clipped bottom on ${w}x${h}`)

      // Strict isotropic 1:1 whale aspect ratio (no stretching/distortion)
      const whaleW = m.whaleBox.maxX - m.whaleBox.minX
      const whaleH = m.whaleBox.maxY - m.whaleBox.minY
      const expectedRatio = 2.0 / (0.748 + 0.754)
      const actualRatio = whaleW / whaleH
      assert.ok(Math.abs(actualRatio - expectedRatio) < 1e-6, `whale aspect ratio distorted on ${w}x${h}`)

      checks++
    }
  }
}

// 3. Verify fontSize visibly scales text when not capped by safe-area ceiling
const mSmall = api.computeAdaptiveMetrics(1280, 760, { text: 'Welcome', font: 'cursive-vector', fontSize: 64 })
const mStd = api.computeAdaptiveMetrics(1280, 760, { text: 'Welcome', font: 'cursive-vector', fontSize: 96 })
const mLarge = api.computeAdaptiveMetrics(1280, 760, { text: 'Welcome', font: 'cursive-vector', fontSize: 136 })
assert.ok(mSmall.vectorScale < mStd.vectorScale, 'fontSize 64 should render smaller than 96')
assert.ok(mStd.vectorScale < mLarge.vectorScale, 'fontSize 96 should render smaller than 136')
assert.ok(mSmall.typoTargetPx < mStd.typoTargetPx && mStd.typoTargetPx < mLarge.typoTargetPx)

console.log(`[smoke-adaptive] PASS (${checks} viewport/text/size combinations verified, 0 clipping, 0 distortion, 0 forced fullscreen)`)
