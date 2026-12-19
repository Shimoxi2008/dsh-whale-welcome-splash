import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
const clientSrc = fs.readFileSync(path.join(ROOT, 'lib/client.js'), 'utf8')

let registeredId = null
let exportedModule = null
const styleTags = []

const stateSlots = []
let stateCursor = 0
const pendingEffects = []

const fakeReact = {
  createElement(type, props, ...children) {
    return { type, props: props || {}, children }
  },
  useState(init) {
    const idx = stateCursor++
    if (!(idx in stateSlots)) {
      stateSlots[idx] = typeof init === 'function' ? init() : init
    }
    return [
      stateSlots[idx],
      (val) => {
        stateSlots[idx] = typeof val === 'function' ? val(stateSlots[idx]) : val
      }
    ]
  },
  useEffect(fn) {
    pendingEffects.push(fn)
  },
  useRef(init) {
    return { current: init }
  }
}

let fetchImpl = () => Promise.resolve({
  ok: true,
  status: 200,
  json: () => Promise.resolve({ ok: true, config: {} })
})

const headNode = {
  appendChild(el) {
    el.parentNode = headNode
    styleTags.push(el)
  },
  removeChild(el) {
    el.parentNode = null
    const i = styleTags.indexOf(el)
    if (i !== -1) styleTags.splice(i, 1)
  }
}

const sandbox = {
  Promise,
  setTimeout,
  window: {
    __DSH_WHALE_SPLASH_BOOT__: 'index',
    __DSH_WHALE_SPLASH_VERSION__: '1.2.0',
    __ModuleLoader__: {
      load(entry) {
        registeredId = entry.id
        exportedModule = entry.factory((mod) => {
          if (mod === 'react') return fakeReact
          throw new Error('unexpected require: ' + mod)
        })
      }
    }
  },
  document: {
    head: headNode,
    documentElement: headNode,
    body: {},
    querySelector: (sel) => {
      if (sel.includes('data-plugin-css')) {
        return styleTags.find((el) => sel.includes(el.dataset?.pluginCss)) || null
      }
      return null
    },
    getElementById: () => null,
    createElement: (tag) => ({ tagName: tag, dataset: {}, textContent: '', parentNode: null })
  },
  fetch: (...args) => fetchImpl(...args)
}

vm.createContext(sandbox)
vm.runInContext(clientSrc, sandbox)

// 1. ModuleLoader ID matches package.json name, AND factory() is strictly side-effect-free
assert.equal(registeredId, pkg.name)
assert.equal(typeof exportedModule.apply, 'function')
assert.equal(typeof exportedModule.Panel, 'function')
assert.equal('inject' in exportedModule, false, 'client must use dynamic ctx.inject instead of static exports.inject')
assert.equal(styleTags.length, 0, 'factory(require) must NOT mutate DOM styles before apply(ctx)')

// 2. Verify apply(ctx) injects styles via ctx.effect, mounts settings.section via slots.inject, and tears down cleanly
let injectedDeps = null
const registeredSlots = []
const capturedDisposers = []
let slotDisposed = false

const fakeCtx = {
  effect(fn) {
    const d = fn()
    if (typeof d === 'function') capturedDisposers.push(d)
  },
  inject(deps, cb) {
    injectedDeps = deps
    cb({
      effect(fn) {
        const d = fn()
        if (typeof d === 'function') capturedDisposers.push(d)
      },
      slots: {
        inject(name, cb2) {
          const innerDispose = cb2()
          return () => {
            slotDisposed = true
            if (typeof innerDispose === 'function') innerDispose()
          }
        },
        register(meta, Component) {
          registeredSlots.push({ meta, Component })
          return () => {
            const idx = registeredSlots.findIndex((r) => r.Component === Component)
            if (idx !== -1) registeredSlots.splice(idx, 1)
          }
        }
      }
    })
  }
}

exportedModule.apply(fakeCtx)
assert.equal(styleTags.length, 1, 'apply(ctx) must inject scoped settings CSS')
assert.deepEqual(Array.from(injectedDeps), ['slots'])
assert.equal(registeredSlots.length, 1)
assert.equal(registeredSlots[0].meta.name, 'settings.section')
assert.equal(registeredSlots[0].meta.id, 'whale-welcome-splash')
assert.equal(registeredSlots[0].meta.label, '蓝鲸启动动画')

// 3. Panel renders cleanly and non-OK HTTP responses (e.g. 401 text) surface HTTP status without JSON SyntaxError
stateCursor = 0
const vnode = fakeReact.createElement(registeredSlots[0].Component, { close: () => {} })
assert.equal(vnode.type, exportedModule.Panel)
const initialTree = exportedModule.Panel()
assert.ok(initialTree && initialTree.props)

fetchImpl = () => Promise.resolve({
  ok: false,
  status: 401,
  json: () => Promise.reject(new SyntaxError('Unexpected token u in JSON'))
})
for (const eff of pendingEffects) eff()
await new Promise((resolve) => setTimeout(resolve, 10))
// stateSlots: [0]=draft, [1]=file, [2]=version, [3]=error, [4]=notice, [5]=busy
assert.equal(stateSlots[3], '读取配置失败：HTTP 401')

// 4. Verify ctx.effect teardown removes <style> AND calls slots disposer
for (const dispose of capturedDisposers) dispose()
assert.equal(styleTags.length, 0, 'effect cleanup must remove injected <style>')
assert.equal(slotDisposed, true, 'effect cleanup must invoke slots disposer')
assert.equal(registeredSlots.length, 0)

// 5. Self-boot must fail closed: a config fetch failure skips the decorative animation instead of enabling defaults.
let failureExports = null
let replayCalls = 0
const failureTags = []
const storageWrites = []
const failHead = { appendChild(el) { el.parentNode = failHead; failureTags.push(el) }, removeChild() {} }
const failureSandbox = {
  Promise,
  setTimeout,
  window: {
    matchMedia: () => ({ matches: false }),
    __ModuleLoader__: {
      load(entry) {
        failureExports = entry.factory((mod) => {
          if (mod === 'react') return fakeReact
          throw new Error('unexpected require: ' + mod)
        })
      }
    },
  },
  document: {
    head: failHead,
    documentElement: failHead,
    body: {},
    querySelector: () => null,
    getElementById: () => null,
    createElement: (tag) => ({ tagName: tag, dataset: {}, textContent: '', parentNode: null }),
  },
  fetch: () => Promise.resolve({ ok: false, status: 503, json: () => Promise.reject(new Error('should not parse an error response')) }),
}
failureSandbox.window.sessionStorage = { getItem: () => null, setItem: (...a) => storageWrites.push(a) }
failureSandbox.window.localStorage = { getItem: () => null, setItem: (...a) => storageWrites.push(a) }
failureSandbox.window.__DSH_WHALE_SPLASH_API__ = { replay() { replayCalls++ } }
vm.createContext(failureSandbox)
vm.runInContext(clientSrc, failureSandbox)
failureExports.apply({ effect(fn) { fn() }, inject() {} })
await new Promise((resolve) => setTimeout(resolve, 650))
assert.equal(replayCalls, 0, 'config failure must not play the default enabled animation')
assert.equal(failureSandbox.window.__DSH_WHALE_SPLASH__, undefined, 'config failure must not install default-enabled state')
assert.equal(failureSandbox.window.__DSH_WHALE_SPLASH_BOOT__, undefined, 'failed self-boot must release its retry guard')
assert.equal(storageWrites.length, 0, 'failed self-boot must not mark the session as played')

console.log('[smoke-client] PASS')
