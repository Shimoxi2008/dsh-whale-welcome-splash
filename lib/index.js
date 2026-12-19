/* ============================================================================
 * dsh-whale-welcome-splash — Host Side (Cordis Plugin)
 * ----------------------------------------------------------------------------
 * Responsibilities:
 *   1) Register host-adaptive DeepSeek whale splash first-paint injection via
 *      both `webserver/index-inject` (DSH >= 0.2.1-rc.2 / Desktop 0.3.x+) and
 *      `$`-safe `webServer.tapIndex` (legacy Web / custom carriers).
 *   2) Serve /dsh-whale-splash/splash.css, /dsh-whale-splash/splash.js
 *      (auth: 'anonymous'), and GET|POST /dsh-whale-splash/config
 *      (auth: 'required', plus legacy connection.requestRejection guard).
 *   3) Persist user settings atomically to $DSH_HOME/dsh-whale-welcome-splash.json.
 *   4) Use non-blocking `inject = []` + dynamic `ctx.inject(['webServer'], ...)`
 *      so non-web/legacy profiles never fail startup.
 * ========================================================================== */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEFAULTS, normalizeConfig } from './config-schema.js'

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const NS = 'dsh-whale-welcome-splash'
const ROUTE_BASE = '/dsh-whale-splash'
const RETRYABLE_RENAME_CODES = new Set(['EPERM', 'EBUSY', 'EACCES'])

function resolveConfigFile() {
  const dshHome = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
  return path.join(dshHome, 'dsh-whale-welcome-splash.json')
}

const PLUGIN_VERSION = (() => {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'package.json'), 'utf8'))
    const v = String(pkg.version || '').trim()
    return v || '1.2.0'
  } catch (err) {
    return '1.2.0'
  }
})()

function readConfig() {
  const file = resolveConfigFile()
  try {
    const raw = fs.readFileSync(file, 'utf8')
    return normalizeConfig(JSON.parse(raw))
  } catch (err) {
    return { ...DEFAULTS }
  }
}

function sleepSync(ms) {
  try {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
  } catch (err) { /* ignore if SharedArrayBuffer unavailable */ }
}

function writeConfig(next) {
  const file = resolveConfigFile()
  const cfg = normalizeConfig(next)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = file + '.' + process.pid + '.' + Date.now() + '.tmp'
  const payload = JSON.stringify(cfg, null, 2) + '\n'
  fs.writeFileSync(tmp, payload, 'utf8')
  try {
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        fs.renameSync(tmp, file)
        return cfg
      } catch (err) {
        if (!err || !RETRYABLE_RENAME_CODES.has(err.code) || attempt === 4) throw err
        sleepSync(25 * (attempt + 1))
      }
    }
    throw new Error('Could not atomically replace the splash configuration')
  } finally {
    try {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp)
    } catch (err) { /* ignore cleanup error */ }
  }
}

function makeReader(rel) {
  let cache = null
  return function read() {
    const file = path.join(PACKAGE_ROOT, rel)
    try {
      const st = fs.statSync(file)
      if (!cache || cache.mtimeMs !== st.mtimeMs) {
        cache = { mtimeMs: st.mtimeMs, text: fs.readFileSync(file, 'utf8') }
      }
      return cache.text
    } catch (err) {
      return ''
    }
  }
}

const readSplashCss = makeReader('lib/splash.css')
const readSplashJs = makeReader('lib/splash.js')

function safeJson(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

// Pure index/slice insertion helpers: immune to String.prototype.replace `$'` / `$&` / `$$` patterns
function insertBeforeRegex(html, regex, fragment) {
  const match = regex.exec(html)
  if (!match) return null
  return html.slice(0, match.index) + fragment + html.slice(match.index)
}

function insertAfterRegex(html, regex, fragment) {
  const match = regex.exec(html)
  if (!match) return null
  const at = match.index + match[0].length
  return html.slice(0, at) + fragment + html.slice(at)
}

// Host-viewport cover only (width:100%; height:100%; inset:0) — NEVER forces fullscreen
const CRITICAL_CSS = [
  'html.dws-lock,html.dws-lock body{overflow:hidden!important}',
  '#dsh-whale-splash-root.dws-boot{position:fixed;inset:0;width:100%;height:100%;z-index:2147483000;background:#070709;-webkit-app-region:no-drag}'
].join('')

const BOOTSTRAP_JS = `(function(){try{
var c=window.__DSH_WHALE_SPLASH__||{};
var root=document.getElementById('dsh-whale-splash-root');
var off=!c.enabled;
var now=new Date();
var day=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
if(!off&&typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)off=true;
if(!off&&c.mode==='session'&&sessionStorage.getItem('dsh-whale-welcome-splash:shown')==='1')off=true;
if(!off&&c.mode==='daily'&&localStorage.getItem('dsh-whale-welcome-splash:day')===day)off=true;
if(off){window.__DSH_WHALE_SPLASH_SKIP__=true;if(root&&root.parentNode)root.parentNode.removeChild(root);}
else{document.documentElement.classList.add('dws-lock');setTimeout(function(){try{var r=document.getElementById('dsh-whale-splash-root');if(r&&r.className&&r.className.indexOf('dws-boot')!==-1){if(r.parentNode)r.parentNode.removeChild(r);document.documentElement.classList.remove('dws-lock');if(document.body)document.body.style.overflow='';window.__DSH_WHALE_SPLASH_FAILED__=true;}}catch(e){}},9000);}
}catch(e){}})()`

const NON_BLOCKING_ASSET_LOADER_JS = `(function(){try{
if(window.__DSH_WHALE_SPLASH_SKIP__||window.__DSH_WHALE_SPLASH_LOADED__)return;
var head=document.head||document.documentElement;if(!head)return;
function heal(){try{var r=document.getElementById('dsh-whale-splash-root');if(r&&r.parentNode)r.parentNode.removeChild(r);document.documentElement.classList.remove('dws-lock');if(document.body)document.body.style.overflow='';window.__DSH_WHALE_SPLASH_FAILED__=true;}catch(e){}}
if(!document.querySelector('link[href^="/dsh-whale-splash/splash.css"]')){var l=document.createElement('link');l.rel='stylesheet';l.href='/dsh-whale-splash/splash.css';l.onerror=heal;head.appendChild(l);}
if(!document.querySelector('script[src^="/dsh-whale-splash/splash.js"]')){var s=document.createElement('script');s.async=true;s.src='/dsh-whale-splash/splash.js';s.onerror=heal;head.appendChild(s);}
}catch(e){}})()`

const name = NS
const inject = []

function resolveService(ctx, key) {
  try {
    if (ctx && typeof ctx.get === 'function') {
      const viaGet = ctx.get(key)
      if (viaGet) return viaGet
    }
  } catch (err) { /* ignore */ }
  return ctx && ctx[key]
}

function sendJson(res, code, payload) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8')
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': String(body.length)
  })
  res.end(body)
}

function sendText(res, contentType, text) {
  const body = Buffer.from(text, 'utf8')
  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': 'no-store',
    'Content-Length': String(body.length)
  })
  res.end(body)
}

function readBody(req, limit = 64 * 1024) {
  return new Promise((resolve) => {
    let size = 0
    const chunks = []
    let settled = false
    function finish(result) {
      if (settled) return
      settled = true
      resolve(result)
    }
    req.on('data', (chunk) => {
      if (settled) return
      size += chunk.length
      if (size > limit) {
        chunks.length = 0
        finish({ tooLarge: true })
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => finish({ text: Buffer.concat(chunks).toString('utf8') }))
    req.on('aborted', () => finish({ error: true }))
    req.on('error', () => finish({ error: true }))
  })
}

function mountWebServer(webCtx) {
  const disposers = []
  const webServer = resolveService(webCtx, 'webServer')

  // Graceful degradation if host serves Electron UI without HTTP webServer
  if (!webServer || typeof webServer.register !== 'function') {
    try {
      webCtx?.logger?.warn?.(
        '[' + NS + '] 当前 profile 没有可用的 webServer；Host 半侧跳过路由与首屏注入，交由客户端半侧处理。'
      )
    } catch (err) { /* ignore */ }
    return
  }

  function rejected(req, res) {
    try {
      const conn = resolveService(webCtx, 'connection')
      if (!conn || typeof conn.requestRejection !== 'function') return false
      const code = conn.requestRejection(req)
      if (code === undefined || code === null || code === false) return false
      res.statusCode = typeof code === 'number' ? code : 403
      res.end()
      return true
    } catch (err) {
      return false
    }
  }

  function registerRoute(route) {
    const inner = route && route.handler
    const wrapped = Object.assign({}, route, {
      handler: async (req, res, peer) => {
        if (rejected(req, res)) return
        return inner(req, res, peer)
      }
    })
    return webServer.register(wrapped)
  }

  try {
    disposers.push(registerRoute({
      kind: 'exact',
      path: ROUTE_BASE + '/splash.css',
      auth: 'anonymous',
      handler: (req, res) => sendText(res, 'text/css; charset=utf-8', readSplashCss())
    }))

    disposers.push(registerRoute({
      kind: 'exact',
      path: ROUTE_BASE + '/splash.js',
      auth: 'anonymous',
      handler: (req, res) => sendText(res, 'application/javascript; charset=utf-8', readSplashJs())
    }))

    disposers.push(registerRoute({
      kind: 'exact',
      path: ROUTE_BASE + '/config',
      auth: 'required',
      handler: async (req, res) => {
        const method = (req.method || 'GET').toUpperCase()
        const file = resolveConfigFile()
        if (method === 'GET') {
          sendJson(res, 200, {
            ok: true,
            version: PLUGIN_VERSION,
            config: readConfig(),
            defaults: DEFAULTS,
            file
          })
          return
        }
        if (method !== 'POST') {
          sendJson(res, 405, { ok: false, error: 'method not allowed' })
          return
        }
        const body = await readBody(req)
        if (body.tooLarge) {
          sendJson(res, 413, { ok: false, error: 'request body too large' })
          return
        }
        if (body.error) {
          sendJson(res, 400, { ok: false, error: 'request body interrupted' })
          return
        }
        const raw = body.text
        let payload = {}
        try {
          payload = raw ? JSON.parse(raw) : {}
        } catch (err) {
          sendJson(res, 400, { ok: false, error: 'invalid json' })
          return
        }
        try {
          if (payload && payload.action === 'reset') {
            const cfgNow = writeConfig(DEFAULTS)
            sendJson(res, 200, { ok: true, version: PLUGIN_VERSION, config: cfgNow, defaults: DEFAULTS, file })
            return
          }
          const current = readConfig()
          const patch = payload && typeof payload.patch === 'object' && payload.patch ? payload.patch : payload
          const cfgNow = writeConfig({ ...current, ...patch })
          sendJson(res, 200, { ok: true, version: PLUGIN_VERSION, config: cfgNow, defaults: DEFAULTS, file })
        } catch (err) {
          sendJson(res, 500, { ok: false, error: String((err && err.message) || err) })
        }
      }
    }))
  } catch (err) {
    try {
      webCtx?.logger?.warn?.('[' + NS + '] 路由注册失败，Host 半侧降级为纯客户端模式:', err)
    } catch (_) { /* ignore */ }
  }

  // Modern DSH (Desktop 0.3.x+ & Web >= 0.2.1-rc.2): structured non-blocking index injections
  if (typeof webCtx.on === 'function') {
    try {
      disposers.push(webCtx.on('webserver/index-inject', (table) => {
        try {
          if (!Array.isArray(table)) return
          if (table.some((row) => row && row.kind === 'global' && row.name === '__DSH_WHALE_SPLASH_BOOT__')) return
          const cfg = readConfig()
          table.push(
            { kind: 'style', text: CRITICAL_CSS },
            { kind: 'global', name: '__DSH_WHALE_SPLASH_BOOT__', value: 'index' },
            { kind: 'global', name: '__DSH_WHALE_SPLASH_VERSION__', value: PLUGIN_VERSION },
            { kind: 'global', name: '__DSH_WHALE_SPLASH__', value: cfg },
            { kind: 'html', placement: 'body', html: '<div id="dsh-whale-splash-root" class="dws-stage-host dws-boot" data-window-drag-exclude="true"></div>' },
            { kind: 'script', placement: 'body', text: BOOTSTRAP_JS + ';' + NON_BLOCKING_ASSET_LOADER_JS }
          )
        } catch (err) {
          try { webCtx?.logger?.warn?.('[' + NS + '] index-inject skipped:', err) } catch (_) { /* ignore */ }
        }
      }))
    } catch (err) {
      try { webCtx?.logger?.warn?.('[' + NS + '] webserver/index-inject registration skipped:', err) } catch (_) { /* ignore */ }
    }
  }

  // Legacy/Web fallback: raw tapIndex using pure index/slice helpers (immune to `$'` replacement patterns)
  if (typeof webServer.tapIndex === 'function') {
    try {
      disposers.push(webServer.tapIndex((html) => {
        if (!html || html.includes('__DSH_WHALE_SPLASH_BOOT__') || html.includes(ROUTE_BASE + '/splash.js')) return html
        const cfg = readConfig()
        const head =
          '<link rel="stylesheet" href="' + ROUTE_BASE + '/splash.css">' +
          '<style id="dsh-whale-splash-critical">' + CRITICAL_CSS + '</style>'
        const body =
          '<div id="dsh-whale-splash-root" class="dws-stage-host dws-boot" data-window-drag-exclude="true"></div>' +
          '<script>window.__DSH_WHALE_SPLASH_BOOT__="index";window.__DSH_WHALE_SPLASH_VERSION__=' +
          safeJson(PLUGIN_VERSION) + ';window.__DSH_WHALE_SPLASH__=' + safeJson(cfg) + ';' +
          BOOTSTRAP_JS + '</script>' +
          '<script defer src="' + ROUTE_BASE + '/splash.js"></script>'

        const withHead = insertBeforeRegex(html, /<\/head>/i, head)
        let out = withHead !== null ? withHead : head + html
        const withBodyOpen = insertAfterRegex(out, /<body(?:\s[^>]*)?>/i, body)
        if (withBodyOpen !== null) {
          out = withBodyOpen
        } else {
          const withBodyClose = insertBeforeRegex(out, /<\/body>/i, body)
          out = withBodyClose !== null ? withBodyClose : out + body
        }
        return out
      }))
    } catch (err) {
      try { webCtx?.logger?.warn?.('[' + NS + '] tapIndex registration skipped:', err) } catch (_) { /* ignore */ }
    }
  }

  if (typeof webCtx.effect === 'function') {
    webCtx.effect(() => () => {
      for (const dispose of disposers) {
        if (typeof dispose === 'function') {
          try { dispose() } catch (err) { /* noop */ }
        }
      }
    })
  }
}

function apply(ctx) {
  if (ctx && typeof ctx.inject === 'function') {
    ctx.inject(['webServer'], mountWebServer)
    return
  }
  mountWebServer(ctx)
}

export { apply, inject, name }
