import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import vm from 'node:vm'
import { EventEmitter } from 'node:events'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-whale-splash-test-'))
process.env.DSH_HOME = tmpHome

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
const hostMod = await import('../lib/index.js')

// 0. Manifest & DSH display assets contract
assert.equal(pkg.version, '1.2.0')
assert.equal(pkg.engines?.dsh, '>=0.3.0-rc.3 <0.4.0')
assert.equal(pkg.dsh?.manifestVersion, 1)
assert.equal(pkg.exports?.['./icon'], './icon.svg')
assert.equal(pkg.exports?.['./locale/*.json'], './locale/*.json')
assert.equal(pkg.files?.includes('icon.svg'), true)
assert.equal(pkg.files?.includes('locale'), true)
assert.equal(pkg.peerDependencies?.['@deepseek-ai/dsh-host-webserver'], '>=0.3.0-rc.3 <0.4.0')
assert.equal(pkg.peerDependencies?.['@deepseek-ai/dsh-client-ui-settings'], '>=0.3.0-rc.3 <0.4.0')
assert.equal(pkg.peerDependencies?.['@deepseek-ai/dsh-client-ui-slots'], '>=0.3.0-rc.3 <0.4.0')
assert.equal(pkg.peerDependencies?.react, '^18.2.0 || ^19.0.0')
assert.equal(pkg.peerDependenciesMeta?.['@deepseek-ai/dsh-host-webserver']?.optional, true)
assert.equal(pkg.peerDependenciesMeta?.['@deepseek-ai/dsh-client-ui-settings']?.optional, true)
assert.equal(pkg.peerDependenciesMeta?.['@deepseek-ai/dsh-client-ui-slots']?.optional, true)
assert.equal(pkg.peerDependenciesMeta?.react?.optional, true)

const iconPath = path.join(ROOT, 'icon.svg')
assert.equal(fs.existsSync(iconPath), true)
const iconStat = fs.statSync(iconPath)
assert.ok(iconStat.size > 0 && iconStat.size < 256 * 1024, 'icon.svg must be under 256 KiB')
const iconSvg = fs.readFileSync(iconPath, 'utf8')
assert.equal(iconSvg.includes('<svg'), true)
assert.equal(/<script/i.test(iconSvg), false, 'icon.svg must not contain script tags')

for (const loc of ['en', 'zh']) {
  const locObj = JSON.parse(fs.readFileSync(path.join(ROOT, 'locale', `${loc}.json`), 'utf8'))
  assert.ok(typeof locObj.meta?.title === 'string' && locObj.meta.title.trim().length > 0)
  assert.ok(typeof locObj.meta?.description === 'string' && locObj.meta.description.trim().length > 0)
}

// 1. Cordis export contract: named exports only, non-blocking inject = []
assert.equal(hostMod.name, 'dsh-whale-welcome-splash')
assert.deepEqual(hostMod.inject, [])
assert.equal(typeof hostMod.apply, 'function')
assert.equal('default' in hostMod, false, 'must not export default')
assert.equal('Config' in hostMod, false, 'must not export Config')

// 2. Graceful degradation when webServer is missing (both direct ctx and ctx.inject)
let warned = false
hostMod.apply({
  logger: { warn: () => { warned = true } }
})
assert.equal(warned, true, 'should log warning and degrade cleanly without webServer')

let warnedInject = false
hostMod.apply({
  inject(deps, cb) {
    assert.deepEqual(Array.from(deps), ['webServer'])
    cb({ logger: { warn: () => { warnedInject = true } } })
  }
})
assert.equal(warnedInject, true, 'should degrade cleanly when injected webCtx lacks webServer')

// 3. Full route registration via dynamic ctx.inject, webserver/index-inject, tapIndex, auth, persistence
const routes = new Map()
const indexInjectListeners = []
let indexTap = null
let rejectCode = null
let includeRequestRejection = true
let disposedCount = 0

function createMockCtx() {
  const disposers = []
  return {
    inject(deps, cb) {
      assert.deepEqual(Array.from(deps), ['webServer'])
      const webCtx = {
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
          get requestRejection() {
            return includeRequestRejection ? () => rejectCode : undefined
          }
        },
        on(event, listener) {
          if (event === 'webserver/index-inject') {
            indexInjectListeners.push(listener)
            return () => {
              const idx = indexInjectListeners.indexOf(listener)
              if (idx !== -1) indexInjectListeners.splice(idx, 1)
              disposedCount++
            }
          }
          return () => {}
        },
        effect(fn) {
          disposers.push(fn())
        }
      }
      cb(webCtx)
    },
    _dispose() {
      for (const d of disposers) {
        if (typeof d === 'function') d()
      }
    }
  }
}

const mockCtx = createMockCtx()
hostMod.apply(mockCtx)
assert.equal(routes.has('/dsh-whale-splash/splash.css'), true)
assert.equal(routes.has('/dsh-whale-splash/splash.js'), true)
assert.equal(routes.has('/dsh-whale-splash/config'), true)
assert.equal(routes.get('/dsh-whale-splash/splash.css').auth, 'anonymous')
assert.equal(routes.get('/dsh-whale-splash/splash.js').auth, 'anonymous')
assert.equal(routes.get('/dsh-whale-splash/config').auth, 'required')
assert.equal(indexInjectListeners.length, 1)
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

function invokeChunks(routePath, chunks) {
  const route = routes.get(routePath)
  return new Promise((resolve, reject) => {
    const req = new EventEmitter()
    req.method = 'POST'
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
    Promise.resolve(route.handler(req, res)).catch(reject)
    for (const chunk of chunks) req.emit('data', chunk)
    req.emit('end')
  })
}

// 4. Legacy connection.requestRejection check AND DSH >= 0.2.2-rc.2 pass-through check
rejectCode = 401
const blocked = await invokeRoute('/dsh-whale-splash/config', 'GET')
assert.equal(blocked.statusCode, 401)
rejectCode = null

includeRequestRejection = false
const modernPass = await invokeRoute('/dsh-whale-splash/config', 'GET')
assert.equal(modernPass.statusCode, 200)
includeRequestRejection = true

// 5. GET default config
const resGet = await invokeRoute('/dsh-whale-splash/config', 'GET')
assert.equal(resGet.statusCode, 200)
const getData = JSON.parse(resGet.body)
assert.equal(getData.ok, true)
assert.equal(getData.version, '1.2.0')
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

// 7. Regression test for `$'` / ``$` `` / `$&` / `$$` / `</script>` / `<!--` in welcome text
const nastyText = "Hi $' $` $& $$ </script> <!--"
const resNasty = await invokeRoute('/dsh-whale-splash/config', 'POST', {
  patch: { text: nastyText }
})
assert.equal(resNasty.statusCode, 200)
assert.equal(JSON.parse(resNasty.body).config.text, nastyText)

const sampleHtml = '<!doctype html><html><head><title>DSH</title></head><body class="dark"><div id="root"></div></body></html>'
const tapped = indexTap(sampleHtml)
assert.equal(tapped.includes('/dsh-whale-splash/splash.css'), true)
assert.equal(tapped.includes('/dsh-whale-splash/splash.js'), true)
assert.equal(tapped.includes('window.__DSH_WHALE_SPLASH_BOOT__="index"'), true)
assert.equal(tapped.includes('<div id="root"></div></body></html>'), true, 'HTML tail must remain intact even with $\' patterns')
assert.equal(indexTap(tapped), tapped, 'tapIndex must be idempotent')

const inlineScriptMatch = /<script>(window\.__DSH_WHALE_SPLASH_BOOT__=[\s\S]*?)<\/script>/.exec(tapped)
assert.ok(inlineScriptMatch, 'inline script must not break on </script> inside text')
const scriptSandbox = {
  window: {},
  document: {
    getElementById: () => null,
    documentElement: { classList: { add() {}, remove() {} } },
    body: { style: {} }
  },
  sessionStorage: { getItem: () => null },
  localStorage: { getItem: () => null },
  setTimeout: () => {}
}
vm.createContext(scriptSandbox)
new vm.Script(inlineScriptMatch[1]).runInContext(scriptSandbox)
assert.equal(scriptSandbox.window.__DSH_WHALE_SPLASH__?.text, nastyText)
assert.equal(scriptSandbox.window.__DSH_WHALE_SPLASH_VERSION__, '1.2.0')

// 8. Test webserver/index-inject (DSH Desktop 0.3.0-rc.4+)
const injectTable = []
indexInjectListeners[0](injectTable)
assert.equal(injectTable.some(r => r.kind === 'script-src'), false, 'must NOT push blocking script-src')
const injectStyle = injectTable.find(r => r.kind === 'style')
const injectBoot = injectTable.find(r => r.kind === 'global' && r.name === '__DSH_WHALE_SPLASH_BOOT__')
const injectVer = injectTable.find(r => r.kind === 'global' && r.name === '__DSH_WHALE_SPLASH_VERSION__')
const injectCfg = injectTable.find(r => r.kind === 'global' && r.name === '__DSH_WHALE_SPLASH__')
const injectHtml = injectTable.find(r => r.kind === 'html' && r.placement === 'body')
const injectScript = injectTable.find(r => r.kind === 'script' && r.placement === 'body')
assert.ok(injectStyle && injectBoot && injectVer && injectCfg && injectHtml && injectScript)
assert.equal(injectBoot.value, 'index')
assert.equal(injectVer.value, '1.2.0')
assert.equal(injectCfg.value.text, nastyText)
assert.equal(injectHtml.html.includes('data-window-drag-exclude="true"'), true)

// Compile & run index-inject script cleanly
const injectSandbox = {
  window: {
    __DSH_WHALE_SPLASH_BOOT__: injectBoot.value,
    __DSH_WHALE_SPLASH_VERSION__: injectVer.value,
    __DSH_WHALE_SPLASH__: injectCfg.value
  },
  document: {
    head: { appendChild() {} },
    getElementById: () => null,
    querySelector: () => null,
    createElement: (tag) => ({ tagName: tag }),
    documentElement: { classList: { add() {}, remove() {} }, appendChild() {} },
    body: { style: {} }
  },
  sessionStorage: { getItem: () => null },
  localStorage: { getItem: () => null },
  setTimeout: () => {}
}
vm.createContext(injectSandbox)
new vm.Script(injectScript.text).runInContext(injectSandbox)

// Daily deduplication uses the local calendar date, not the UTC date.
assert.equal(injectScript.text.includes('getFullYear()'), true, 'daily key must use local date fields')
assert.equal(injectScript.text.includes('toISOString()'), false, 'UTC ISO date must not drive local daily mode')
const FakeLocalDate = class extends Date {
  constructor(...args) {
    if (args.length === 0) super(2026, 11, 19, 0, 30, 0)
    else super(...args)
  }
}
const dailySandbox = {
  Date: FakeLocalDate,
  window: {
    __DSH_WHALE_SPLASH_BOOT__: 'index',
    __DSH_WHALE_SPLASH_VERSION__: '1.2.0',
    __DSH_WHALE_SPLASH__: { ...injectCfg.value, enabled: true, mode: 'daily' }
  },
  document: {
    getElementById: () => null,
    querySelector: () => null,
    documentElement: { classList: { add() {}, remove() {} } },
    body: { style: {} }
  },
  sessionStorage: { getItem: () => null },
  localStorage: { getItem: (key) => key === 'dsh-whale-welcome-splash:day' ? '2026-12-19' : null },
  setTimeout: () => {}
}
vm.createContext(dailySandbox)
new vm.Script(injectScript.text).runInContext(dailySandbox)
assert.equal(dailySandbox.window.__DSH_WHALE_SPLASH_SKIP__, true, 'daily mode should skip after local midnight, before 08:00 China time')

// Idempotency: second call to webserver/index-inject skips; tapIndex on pre-injected HTML skips
const lenBefore = injectTable.length
indexInjectListeners[0](injectTable)
assert.equal(injectTable.length, lenBefore, 'webserver/index-inject must be idempotent')
assert.equal(
  indexTap('<html><head><script>globalThis["__DSH_WHALE_SPLASH_BOOT__"] = "index"</script></head><body></body></html>'),
  '<html><head><script>globalThis["__DSH_WHALE_SPLASH_BOOT__"] = "index"</script></head><body></body></html>'
)

// Unicode truncation counts code points, and an oversized POST gets a clean 413 without rewriting settings.
const emojiText = '😀'.repeat(50)
const resEmoji = await invokeRoute('/dsh-whale-splash/config', 'POST', { patch: { text: emojiText } })
assert.equal(resEmoji.statusCode, 200)
assert.equal(JSON.parse(resEmoji.body).config.text, '😀'.repeat(48))
const beforeOversized = fs.readFileSync(path.join(tmpHome, 'dsh-whale-welcome-splash.json'), 'utf8')
const resOversized = await invokeChunks('/dsh-whale-splash/config', [Buffer.alloc(70 * 1024, 0x61)])
assert.equal(resOversized.statusCode, 413)
assert.equal(JSON.parse(resOversized.body).error, 'request body too large')
assert.equal(fs.readFileSync(path.join(tmpHome, 'dsh-whale-welcome-splash.json'), 'utf8'), beforeOversized)

// 9. Reset action restores defaults
const resReset = await invokeRoute('/dsh-whale-splash/config', 'POST', { action: 'reset' })
assert.equal(JSON.parse(resReset.body).config.fontSize, 96)
assert.equal(JSON.parse(resReset.body).config.text, 'Welcome DeepSeek')

// 10. Teardown disposes routes, index-inject listener, and tapIndex cleanly
mockCtx._dispose()
assert.equal(routes.size, 0)
assert.equal(indexInjectListeners.length, 0)
assert.equal(indexTap, null)
assert.equal(disposedCount, 5)

fs.rmSync(tmpHome, { recursive: true, force: true })
console.log('[smoke-host] PASS')
