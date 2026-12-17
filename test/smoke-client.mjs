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
const appendedStyles = []

const fakeReact = {
  createElement(type, props, ...children) {
    return { type, props: props || {}, children }
  },
  useState(init) {
    return [typeof init === 'function' ? init() : init, () => {}]
  },
  useEffect() {},
  useRef(init) { return { current: init } }
}

const sandbox = {
  window: {
    __DSH_WHALE_SPLASH_BOOT__: 'index',
    __DSH_WHALE_SPLASH_VERSION__: '1.0.0',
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
    head: { appendChild(el) { appendedStyles.push(el) } },
    documentElement: { appendChild(el) { appendedStyles.push(el) } },
    body: {},
    querySelector: () => null,
    getElementById: () => null,
    createElement: (tag) => ({ tagName: tag, dataset: {}, textContent: '' })
  },
  fetch: () => Promise.resolve({ json: () => Promise.resolve({ ok: true, config: {} }) })
}

vm.createContext(sandbox)
vm.runInContext(clientSrc, sandbox)

// 1. ModuleLoader ID must match package.json name
assert.equal(registeredId, pkg.name)
assert.equal(typeof exportedModule.apply, 'function')
assert.equal(typeof exportedModule.Panel, 'function')
assert.equal('inject' in exportedModule, false, 'client must use dynamic ctx.inject instead of static exports.inject')
assert.equal(appendedStyles.length, 1, 'scoped settings CSS should be injected')

// 2. Verify dynamic slots injection & settings.section registration
let injectedDeps = null
const registeredSlots = []

const fakeCtx = {
  inject(deps, cb) {
    injectedDeps = deps
    cb({
      effect(fn) { fn() },
      slots: {
        inject(name, cb2) { cb2() },
        register(meta, render) {
          registeredSlots.push({ meta, render })
        }
      }
    })
  }
}

exportedModule.apply(fakeCtx)
assert.deepEqual(Array.from(injectedDeps), ['slots'])
assert.equal(registeredSlots.length, 1)
assert.equal(registeredSlots[0].meta.name, 'settings.section')
assert.equal(registeredSlots[0].meta.id, 'whale-welcome-splash')
assert.equal(registeredSlots[0].meta.label, '蓝鲸启动动画')

// 3. Panel renders cleanly without throwing
const vnode = registeredSlots[0].render()
assert.equal(vnode.type, exportedModule.Panel)

console.log('[smoke-client] PASS')
