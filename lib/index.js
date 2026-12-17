/* ============================================================================
 * dsh-whale-welcome-splash — Host Side (Cordis Plugin)
 * ----------------------------------------------------------------------------
 * Responsibilities:
 *   1) Tap host index.html to inject the host-adaptive DeepSeek whale splash
 *      overlay (strictly scoped to the host viewport, NEVER forcing fullscreen).
 *   2) Serve /dsh-whale-splash/splash.css, /dsh-whale-splash/splash.js, and
 *      GET|POST /dsh-whale-splash/config behind DSH's connection trust gate.
 *   3) Persist user settings atomically to $DSH_HOME/dsh-whale-welcome-splash.json.
 * ========================================================================== */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEFAULTS, normalizeConfig } from './config-schema.js'

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const NS = 'dsh-whale-welcome-splash'
const ROUTE_BASE = '/dsh-whale-splash'

function resolveConfigFile() {
  const dshHome = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
  return path.join(dshHome, 'dsh-whale-welcome-splash.json')
}

const PLUGIN_VERSION = (() => {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'package.json'), 'utf8'))
    const v = String(pkg.version || '').trim()
    return v || '1.0.0'
  } catch (err) {
    return '1.0.0'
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

function writeConfig(next) {
  const file = resolveConfigFile()
  const cfg = normalizeConfig(next)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = file + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2) + '\n', 'utf8')
  fs.renameSync(tmp, file)
  return cfg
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
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '')
}

// Host-viewport cover only (width:100%; height:100%; inset:0) — NEVER forces fullscreen
const CRITICAL_CSS = [
  'html.dws-lock,html.dws-lock body{overflow:hidden!important}',
  '#dsh-whale-splash-root.dws-boot{position:fixed;inset:0;width:100%;height:100%;z-index:2147483000;background:#070709}'
].join('')

const BOOTSTRAP_JS = `(function(){try{
var c=window.__DSH_WHALE_SPLASH__||{};
var root=document.getElementById('dsh-whale-splash-root');
var off=!c.enabled;
if(!off&&c.mode==='session'&&sessionStorage.getItem('dsh-whale-welcome-splash:shown')==='1')off=true;
if(!off&&c.mode==='daily'&&localStorage.getItem('dsh-whale-welcome-splash:day')===new Date().toISOString().slice(0,10))off=true;
if(off){window.__DSH_WHALE_SPLASH_SKIP__=true;if(root&&root.parentNode)root.parentNode.removeChild(root);}
else{document.documentElement.classList.add('dws-lock');setTimeout(function(){try{var r=document.getElementById('dsh-whale-splash-root');if(r&&r.className&&r.className.indexOf('dws-boot')!==-1){if(r.parentNode)r.parentNode.removeChild(r);document.documentElement.classList.remove('dws-lock');if(document.body)document.body.style.overflow='';window.__DSH_WHALE_SPLASH_FAILED__=true;}}catch(e){}},9000);}
}catch(e){}})()`

const name = NS
const inject = ['webServer', 'connection']

function resolveService(ctx, key) {
  try {
    if (typeof ctx.get === 'function') {
      const viaGet = ctx.get(key)
      if (viaGet) return viaGet
    }
  } catch (err) { /* ignore */ }
  return ctx && ctx[key]
}

function hasRoutes(server) {
  return !!server && typeof server.register === 'function' && typeof server.tapIndex === 'function'
}

function apply(ctx) {
  const disposers = []
  const webServer = resolveService(ctx, 'webServer')

  // Graceful degradation if host serves Electron UI without HTTP webServer
  if (!hasRoutes(webServer)) {
    try {
      ctx?.logger?.warn?.(
        '[' + NS + '] 当前 profile 没有可用的 webServer；Host 半侧跳过路由与首屏注入，交由客户端半侧处理。'
      )
    } catch (err) { /* ignore */ }
    return
  }

  function rejected(req, res) {
    try {
      const conn = resolveService(ctx, 'connection')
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
      handler: async (req, res) => {
        if (rejected(req, res)) return
        return inner(req, res)
      }
    })
    return webServer.register(wrapped)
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
      req.on('data', (chunk) => {
        size += chunk.length
        if (size > limit) {
          req.destroy()
          resolve('')
          return
        }
        chunks.push(chunk)
      })
      req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
      req.on('error', () => resolve(''))
    })
  }

  disposers.push(registerRoute({
    kind: 'exact',
    path: ROUTE_BASE + '/splash.css',
    handler: (req, res) => sendText(res, 'text/css; charset=utf-8', readSplashCss())
  }))

  disposers.push(registerRoute({
    kind: 'exact',
    path: ROUTE_BASE + '/splash.js',
    handler: (req, res) => sendText(res, 'application/javascript; charset=utf-8', readSplashJs())
  }))

  disposers.push(registerRoute({
    kind: 'exact',
    path: ROUTE_BASE + '/config',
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
      const raw = await readBody(req)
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

  disposers.push(webServer.tapIndex((html) => {
    if (!html || html.includes(ROUTE_BASE + '/splash.js')) return html
    const cfg = readConfig()
    const head =
      '<link rel="stylesheet" href="' + ROUTE_BASE + '/splash.css">' +
      '<style id="dsh-whale-splash-critical">' + CRITICAL_CSS + '</style>'
    const body =
      '<div id="dsh-whale-splash-root" class="dws-stage-host dws-boot"></div>' +
      '<script>window.__DSH_WHALE_SPLASH_BOOT__="index";window.__DSH_WHALE_SPLASH_VERSION__=' +
      safeJson(PLUGIN_VERSION) + ';window.__DSH_WHALE_SPLASH__=' + safeJson(cfg) + ';' +
      BOOTSTRAP_JS + '</script>' +
      '<script defer src="' + ROUTE_BASE + '/splash.js"></script>'

    let out = html
    if (out.includes('</head>')) out = out.replace('</head>', head + '</head>')
    else out = head + out
    if (out.includes('<body>')) out = out.replace('<body>', '<body>' + body)
    else if (out.includes('</body>')) out = out.replace('</body>', body + '</body>')
    else out = out + body
    return out
  }))

  if (typeof ctx.effect === 'function') {
    ctx.effect(() => () => {
      for (const dispose of disposers) {
        try { dispose() } catch (err) { /* noop */ }
      }
    })
  }
}

export { apply, inject, name }
