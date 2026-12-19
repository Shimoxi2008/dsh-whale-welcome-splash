#!/usr/bin/env node
/* Optional real-browser regressions. Requires `playwright-core` (devDependency) and a local Chrome/Chromium.
 * Set CHROME_PATH when the browser is not in a standard Windows location.
 */
'use strict'

const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

let chromium
try {
  ({ chromium } = require('playwright-core'))
} catch (error) {
  console.error('Install optional test dependency first: npm install --no-save playwright-core')
  throw error
}

const ROOT = path.resolve(__dirname, '..')
const candidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean)
const executablePath = candidates.find(file => fs.existsSync(file))
if (!executablePath) throw new Error('Set CHROME_PATH to a local Chrome or Edge executable')

async function main() {
  const tempHome = fs.mkdtempSync(path.join(os.tmpdir(), 'splash-browser-test-'))
  process.env.DSH_HOME = tempHome
  const host = await import(pathToFileURL(path.join(ROOT, 'lib/index.js')).href)
  let tapIndex
  host.apply({
    webServer: { register() { return () => {} }, tapIndex(fn) { tapIndex = fn; return () => {} } },
    connection: {},
    effect(fn) { return fn() },
  })
  const base = '<!doctype html><html><head><meta charset="utf-8"><title>splash-test</title></head><body><div id="root"></div></body></html>'
  const html = tapIndex(base)
  const browser = await chromium.launch({ executablePath, headless: true })
  try {
    async function bootPage(name, initScript) {
      const context = await browser.newContext({ viewport: { width: 960, height: 540 } })
      const page = await context.newPage()
      const errors = []
      const warnings = []
      page.on('pageerror', e => errors.push(String(e)))
      page.on('console', msg => { if (msg.type() === 'warning' && msg.text().includes('dsh-whale-splash')) warnings.push(msg.text()) })
      await page.addInitScript(initScript)
      await page.route('http://splash.test/**', route => {
        const pathname = new URL(route.request().url()).pathname
        if (pathname === '/') return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html })
        if (pathname === '/dsh-whale-splash/splash.css') return route.fulfill({ status: 200, contentType: 'text/css', body: fs.readFileSync(path.join(ROOT, 'lib/splash.css')) })
        if (pathname === '/dsh-whale-splash/splash.js') return route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(ROOT, 'lib/splash.js')) })
        return route.fulfill({ status: 404, body: '' })
      })
      await page.goto('http://splash.test/', { waitUntil: 'load' })
      return { context, page, errors, warnings, name }
    }
    async function state(page) {
      return page.evaluate(() => {
        const root = document.getElementById('dsh-whale-splash-root')
        return {
          rootPresent: Boolean(root), htmlClass: document.documentElement.className,
          shown: sessionStorage.getItem('dsh-whale-welcome-splash:shown'),
          failed: window.__DSH_WHALE_SPLASH_FAILED__ === true,
        }
      })
    }

    const cases = await Promise.all([
      bootPage('no-context', () => { HTMLCanvasElement.prototype.getContext = function () { return null } }),
      bootPage('frame-error', () => {
        CanvasRenderingContext2D.prototype.createRadialGradient = function () { throw new Error('injected render failure') }
      }),
    ])
    await new Promise(resolve => setTimeout(resolve, 1400))
    for (const c of cases) {
      const s = await state(c.page)
      assert.equal(c.errors.length, 0, `${c.name}: no uncaught page error`)
      assert.equal(c.warnings.length, 1, `${c.name}: failure should be contained and reported`)
      assert.equal(c.warnings[0].startsWith('[dsh-whale-splash] animation aborted:'), true)
      assert.equal(s.rootPresent, false, `${c.name}: overlay must be removed`)
      assert.equal(s.htmlClass.includes('dws-lock'), false, `${c.name}: host scroll must be unlocked`)
      assert.equal(s.failed, true, `${c.name}: failure flag must be set`)
      if (c.name === 'no-context') assert.equal(s.shown, null, 'a failed first frame must not mark the session as played')
      await c.context.close()
    }

    // A healthy first frame marks the session as played; the default skip control remains usable.
    const normal = await bootPage('normal', () => {})
    await new Promise(resolve => setTimeout(resolve, 950))
    const playing = await state(normal.page)
    assert.equal(playing.rootPresent, true, 'healthy animation should be running')
    assert.equal(playing.shown, '1', 'session is marked only after the first frame rendered')
    assert.equal(playing.failed, false)
    await normal.page.click('#dsh-whale-splash-root .dws-skip-btn')
    await new Promise(resolve => setTimeout(resolve, 650))
    const skipped = await state(normal.page)
    assert.equal(skipped.rootPresent, false, 'skip should dismiss the overlay')
    assert.equal(skipped.htmlClass.includes('dws-lock'), false)
    assert.equal(normal.errors.length, 0)
    await normal.context.close()

    // Budget check + typography font fallback in a real Canvas implementation.
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 })
    const page = await context.newPage()
    await page.addInitScript(() => {
      window.__seenFonts = []
      const original = CanvasRenderingContext2D.prototype.fillText
      CanvasRenderingContext2D.prototype.fillText = function (...args) {
        window.__seenFonts.push(this.font)
        return original.apply(this, args)
      }
    })
    await page.goto(pathToFileURL(path.join(ROOT, 'preview/index.html')).href)
    const result = await page.evaluate(() => {
      const stage = document.createElement('div')
      stage.style.cssText = 'position:fixed;left:0;top:0;width:900px;height:500px'
      document.body.appendChild(stage)
      window.__seenFonts.length = 0
      const api = window.__DSH_WHALE_SPLASH_API__
      const custom = api.mountPreview(stage, { text: 'Font probe', font: 'custom', customFont: '' }, { initialSec: 5.15 })
      const customFont = window.__seenFonts.slice()
      custom.destroy()
      return { customFont }
    })
    assert.ok(result.customFont.length > 0)
    assert.equal(result.customFont.every(f => f.includes('sans-serif') && !f.includes('cursive')), true, 'blank custom font falls back to sans-serif')
    const canvasInfo = await page.evaluate(() => {
      // Reserve a full CSS viewport for a 1920x1080@2x host without taking a screenshot.
      const host = document.createElement('div')
      host.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh'
      document.body.appendChild(host)
      window.__DSH_WHALE_SPLASH_MANUAL_ONLY__ = true
      const api = window.__DSH_WHALE_SPLASH_API__
      const ctrl = api.mountPreview(host, { text: 'Budget', font: 'cursive-vector' }, { loop: false })
      const canvas = host.querySelector('canvas')
      const info = { cssWidth: host.clientWidth, cssHeight: host.clientHeight, backingWidth: canvas.width, backingHeight: canvas.height }
      ctrl.destroy()
      return info
    })
    assert.ok(canvasInfo.backingWidth * canvasInfo.backingHeight <= 2450000, 'backing store must stay inside the pixel budget')
    assert.ok(canvasInfo.backingWidth < 2200, '2x full-HD must not allocate a 3840px-wide stage')
    await context.close()
  } finally {
    await browser.close()
    fs.rmSync(tempHome, { recursive: true, force: true })
  }
  console.log('[browser-regressions] PASS')
}

main().catch(error => { console.error(error); process.exitCode = 1 })
