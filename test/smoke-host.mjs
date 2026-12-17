import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { EventEmitter } from 'node:events'

const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-whale-splash-test-'))
process.env.DSH_HOME = tmpHome

const hostMod = await import('../lib/index.js')

// 1. Cordis export contract: named exports only, no default or Config export
assert.equal(hostMod.name, 'dsh-whale-welcome-splash')
assert.deepEqual(hostMod.inject, ['webServer', 'connection'])
assert.equal(typeof hostMod.apply, 'function')
assert.equal('default' in hostMod, false, 'must not export default')
assert.equal('Config' in hostMod, false, 'must not export Config')

// 2. Graceful degradation when webServer is missing
let warned = false
hostMod.apply({
  logger: { warn: () => { warned = true } }
})
assert.equal(warned, true, 'should log warning and degrade cleanly without webServer')

// 3. Full route registration, tapIndex injection, trust gate, and config persistence
const routes = new Map()
let indexTap = null
let rejectCode = null
let disposedCount = 0

const mockCtx = {
  webServer: {
    register(route) {
      routes.set(route.path, route)
      return () => {
        routes.delete(route.path)
        disposedCount++
      }
    },
    tapIndex(fn) {
      indexTap = fn
      return () => {
        indexTap = null
        disposedCount++
      }
    }
  },
  connection: {
    requestRejection() {
      return rejectCode
    }
  },
  effect(fn) {
    this._dispose = fn()
  }
}

hostMod.apply(mockCtx)
assert.equal(routes.has('/dsh-whale-splash/splash.css'), true)
assert.equal(routes.has('/dsh-whale-splash/splash.js'), true)
assert.equal(routes.has('/dsh-whale-splash/config'), true)
assert.equal(typeof indexTap, 'function')

function invokeRoute(routePath, method = 'GET', bodyObj = null) {
  const route = routes.get(routePath)
  return new Promise((resolve) => {
    const req = new EventEmitter()
    req.method = method
    req.url = routePath
    const res = {
      statusCode: 200,
      headers: {},
      body: '',
      writeHead(code, headers) {
        this.statusCode = code
        this.headers = headers || {}
      },
      end(chunk) {
        if (chunk) this.body += Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk)
        resolve(this)
      }
    }
    const p = route.handler(req, res)
    if (bodyObj !== null) {
      req.emit('data', Buffer.from(JSON.stringify(bodyObj), 'utf8'))
    }
    req.emit('end')
    Promise.resolve(p).catch(() => {})
  })
}

// 4. Trust gate check (401 when connection rejects)
rejectCode = 401
const blocked = await invokeRoute('/dsh-whale-splash/config', 'GET')
assert.equal(blocked.statusCode, 401)
rejectCode = null

// 5. GET default config
const resGet = await invokeRoute('/dsh-whale-splash/config', 'GET')
assert.equal(resGet.statusCode, 200)
const getData = JSON.parse(resGet.body)
assert.equal(getData.ok, true)
assert.equal(getData.config.text, 'Welcome DeepSeek')
assert.equal(getData.config.font, 'cursive-vector')
assert.equal(getData.config.fontSize, 96)

// 6. POST custom text, font, customFont, and out-of-range fontSize clamping
const resPost = await invokeRoute('/dsh-whale-splash/config', 'POST', {
  patch: {
    text: 'Hello World',
    font: 'custom',
    customFont: 'KaiTi',
    fontSize: 999,
    speed: 1.5,
    mode: 'always'
  }
})
assert.equal(resPost.statusCode, 200)
const postData = JSON.parse(resPost.body)
assert.equal(postData.config.text, 'Hello World')
assert.equal(postData.config.font, 'custom')
assert.equal(postData.config.customFont, 'KaiTi')
assert.equal(postData.config.fontSize, 160, 'fontSize should clamp to upper bound 160')
assert.equal(postData.config.speed, 1.5)
assert.equal(postData.config.mode, 'always')

// Verify atomic disk persistence
const savedFile = path.join(tmpHome, 'dsh-whale-welcome-splash.json')
assert.equal(fs.existsSync(savedFile), true)
const onDisk = JSON.parse(fs.readFileSync(savedFile, 'utf8'))
assert.equal(onDisk.text, 'Hello World')
assert.equal(onDisk.fontSize, 160)

// 7. tapIndex injects adaptive host overlay once (never duplicates)
const sampleHtml = '<!doctype html><html><head><title>DSH</title></head><body><div id="root"></div></body></html>'
const tapped = indexTap(sampleHtml)
assert.equal(tapped.includes('/dsh-whale-splash/splash.css'), true)
assert.equal(tapped.includes('/dsh-whale-splash/splash.js'), true)
assert.equal(tapped.includes('window.__DSH_WHALE_SPLASH_BOOT__="index"'), true)
assert.equal(tapped.includes('Hello World'), true)
assert.equal(indexTap(tapped), tapped, 'tapIndex must be idempotent')

// 8. Reset action restores defaults
const resReset = await invokeRoute('/dsh-whale-splash/config', 'POST', { action: 'reset' })
assert.equal(JSON.parse(resReset.body).config.fontSize, 96)
assert.equal(JSON.parse(resReset.body).config.text, 'Welcome DeepSeek')

// 9. Teardown disposes routes & tapIndex cleanly
mockCtx._dispose()
assert.equal(routes.size, 0)
assert.equal(indexTap, null)
assert.equal(disposedCount, 4)

fs.rmSync(tmpHome, { recursive: true, force: true })
console.log('[smoke-host] PASS')
