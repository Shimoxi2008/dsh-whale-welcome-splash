/**
 * dsh-whale-welcome-splash — Client Side (Visual Settings UI + Self-Boot Fallback)
 * ----------------------------------------------------------------------------
 * Zero-build DSH ModuleLoader bundle.
 * Registers a native visual settings panel under Settings -> 「蓝鲸启动动画」
 * where users can customize:
 *   - 欢迎文字内容 (text + quick presets)
 *   - 字体样式 (6 presets + custom local system font)
 *   - 字号大小 (40px..160px slider + quick chips, auto-clamped to host viewport)
 *   - 播放时机 / 倍速 / 跳过开关 + 嵌入式自适应实时预览 + 当前窗口完整预览
 *
 * Strictly forbids forced fullscreen — both startup playback and preview adapt
 * cleanly to the host application's current viewport size.
 */
window.__ModuleLoader__.load({
  id: 'dsh-whale-welcome-splash',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })

    var react = require('react')
    var h = react.createElement

    var ROUTE_BASE = '/dsh-whale-splash'
    var API = ROUTE_BASE + '/config'
    var FALLBACK_VERSION = '1.2.0'
    var STYLE_ID = 'dsh-whale-welcome-splash/settings.css'

    var DEFAULTS = {
      enabled: true,
      mode: 'session',
      text: 'Welcome DeepSeek',
      font: 'cursive-vector',
      customFont: '',
      fontSize: 96,
      speed: 1,
      allowSkip: true
    }

    var TEXT_PRESETS = [
      'Welcome DeepSeek',
      'DeepSeek Harness',
      'Hello World',
      'Welcome Graphene',
      'Welcome 石墨烯'
    ]

    var FONT_STYLES = [
      { id: 'cursive-vector', title: 'Apple 霓虹连笔', desc: '矢量单笔流光手写体（推荐）' },
      { id: 'calligraphy', title: '艺术书法体', desc: '斜体手写与楷体笔意' },
      { id: 'modern', title: '极简无衬线', desc: '纤细现代黑体 / 苹方风格' },
      { id: 'serif', title: '优雅衬线体', desc: '经典斜体衬线 / 宋体' },
      { id: 'mono', title: '极客等宽体', desc: '终端代码等宽风格' },
      { id: 'custom', title: '自定义字体', desc: '指定任意本机系统字体名' }
    ]

    var SIZE_PRESETS = [
      { label: '小 · 64px', value: 64 },
      { label: '标准 · 96px', value: 96 },
      { label: '大 · 128px', value: 128 },
      { label: '特大 · 152px', value: 152 }
    ]

    /* ── Scoped Settings Styles (DSH native CSS tokens + clean fallbacks) ─── */
    var CSS = [
      '.__dws_root{max-width:680px;display:flex;flex-direction:column;gap:14px;font-size:13px;color:var(--dsw-alias-label-primary,#eef2ff)}',
      '.__dws_header{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}',
      '.__dws_version{font-family:ui-monospace,Consolas,monospace;font-size:12px;letter-spacing:.04em;color:var(--dsw-alias-label-tertiary,#8e99b3)}',
      '.__dws_badge{font-size:11px;padding:3px 9px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2,rgba(120,145,255,.28));background:rgba(77,107,254,.12);color:var(--dsw-alias-state-business-primary,#6d8cff)}',
      '.__dws_group{border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.12));border-radius:12px;padding:14px 16px;display:flex;flex-direction:column;gap:12px;background:var(--dsw-alias-bg-layer-2,transparent)}',
      '.__dws_groupTitle{font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary,#8e99b3)}',
      '.__dws_field{display:flex;flex-direction:column;gap:6px}',
      '.__dws_labelRow{display:flex;align-items:center;justify-content:space-between;gap:8px}',
      '.__dws_label{font-size:12px;font-weight:600;color:var(--dsw-alias-label-primary,#eef2ff)}',
      '.__dws_hint{font-size:11px;line-height:1.55;color:var(--dsw-alias-label-tertiary,#8e99b3)}',
      '.__dws_row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '.__dws_two{display:grid;grid-template-columns:1fr 1fr;gap:12px}',
      '@media (max-width:560px){.__dws_two{grid-template-columns:1fr}}',
      '.__dws_input{border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.16));background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.04));font:inherit;color:var(--dsw-alias-label-primary,#eef2ff);border-radius:8px;padding:7px 11px;font-size:13px;box-sizing:border-box;width:100%;outline:none;transition:border-color 160ms ease}',
      '.__dws_input:focus{border-color:var(--dsw-alias-state-business-primary,#4d6bfe)}',
      '.__dws_select{border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.16));background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.04));color:var(--dsw-alias-label-primary,#eef2ff);border-radius:8px;padding:7px 10px;font:inherit;font-size:13px;width:100%;box-sizing:border-box}',
      '.__dws_chips{display:flex;gap:6px;flex-wrap:wrap}',
      '.__dws_chip{border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.15));background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.04));color:var(--dsw-alias-label-primary,#dbe4ff);border-radius:999px;padding:4px 10px;font-size:11px;cursor:pointer;transition:all 150ms ease}',
      '.__dws_chip:hover{border-color:var(--dsw-alias-state-business-primary,#4d6bfe)}',
      '.__dws_chipActive{border-color:var(--dsw-alias-state-business-primary,#4d6bfe);background:rgba(77,107,254,.2);color:var(--dsw-alias-label-primary,#fff)}',
      '.__dws_fontGrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}',
      '@media (max-width:560px){.__dws_fontGrid{grid-template-columns:repeat(2,minmax(0,1fr))}}',
      '.__dws_fontCard{text-align:left;border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.14));background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.03));color:var(--dsw-alias-label-primary,#eef2ff);border-radius:10px;padding:9px 10px;cursor:pointer;display:flex;flex-direction:column;gap:3px;transition:border-color 150ms ease,background 150ms ease}',
      '.__dws_fontCard:hover{border-color:var(--dsw-alias-state-business-primary,#4d6bfe)}',
      '.__dws_fontCardActive{border-color:var(--dsw-alias-state-business-primary,#4d6bfe);background:rgba(77,107,254,.16);box-shadow:inset 0 0 0 1px rgba(77,107,254,.35)}',
      '.__dws_fontTitle{font-size:12px;font-weight:600}',
      '.__dws_fontDesc{font-size:11px;color:var(--dsw-alias-label-tertiary,#8e99b3);line-height:1.35}',
      '.__dws_range{flex:1 1 200px;accent-color:var(--dsw-alias-state-business-primary,#4d6bfe);cursor:pointer}',
      '.__dws_valPill{font-family:ui-monospace,Consolas,monospace;font-size:12px;padding:2px 8px;border-radius:6px;background:rgba(77,107,254,.14);color:var(--dsw-alias-state-business-primary,#7fa0ff);min-width:48px;text-align:center}',
      '.__dws_check{display:flex;align-items:flex-start;gap:8px;cursor:pointer}',
      '.__dws_check input{margin-top:2px;accent-color:var(--dsw-alias-state-business-primary,#4d6bfe)}',
      '.__dws_checkText{display:flex;flex-direction:column;gap:2px}',
      '.__dws_previewBox{position:relative;width:100%;aspect-ratio:16/9;min-height:180px;max-height:300px;border-radius:10px;overflow:hidden;border:1px solid var(--dsw-alias-border-l2,rgba(120,145,255,.24));background:#070709}',
      '.__dws_previewStage{position:relative;width:100%;height:100%}',
      '.__dws_previewBar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}',
      '.__dws_actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:2px}',
      '.__dws_btn{border:1px solid var(--dsw-alias-border-l2,rgba(255,255,255,.16));background:var(--dsw-alias-bg-layer-3,rgba(255,255,255,.05));color:var(--dsw-alias-label-primary,#eef2ff);border-radius:8px;padding:7px 14px;font:inherit;font-size:13px;cursor:pointer;transition:border-color 150ms ease,background 150ms ease}',
      '.__dws_btn:hover:not(:disabled){border-color:var(--dsw-alias-state-business-primary,#4d6bfe)}',
      '.__dws_btn:disabled{opacity:.5;cursor:default}',
      '.__dws_btnPrimary{border-color:var(--dsw-alias-state-business-primary,#4d6bfe);background:var(--dsw-alias-state-business-primary,#4d6bfe);color:#fff}',
      '.__dws_status{font-size:12px;color:var(--dsw-alias-label-tertiary,#8e99b3)}',
      '.__dws_ok{font-size:12px;color:var(--dsw-alias-state-business-primary,#6d8cff)}',
      '.__dws_err{font-size:12px;color:var(--dsw-alias-state-error-primary,#f85149)}'
    ].join('')

    function installSettingsCss() {
      if (typeof document === 'undefined') return undefined
      if (document.querySelector('style[data-plugin-css="' + STYLE_ID + '"]') !== null) return undefined
      var tag = document.createElement('style')
      tag.dataset.plugin = 'dsh-whale-welcome-splash'
      tag.dataset.pluginCss = STYLE_ID
      tag.textContent = CSS
      ;(document.head || document.documentElement).appendChild(tag)
      return function () {
        try {
          if (tag && tag.parentNode) tag.parentNode.removeChild(tag)
        } catch (e) {}
      }
    }

    function fetchJson(url, options) {
      return fetch(url, options).then(function (r) {
        if (!r || !r.ok) {
          var code = r && r.status ? String(r.status) : 'network error'
          throw new Error('HTTP ' + code)
        }
        return r.json()
      })
    }

    /* ── Asset Loader (shared by Self-Boot and Settings Live Preview) ─────── */
    var enginePromise = null

    function loadCss(href) {
      return new Promise(function (resolve, reject) {
        if (document.querySelector('link[href^="' + href + '"]')) { resolve(); return }
        var link = document.createElement('link')
        link.rel = 'stylesheet'
        link.href = href
        link.addEventListener('load', function () { resolve() })
        link.addEventListener('error', function () { reject(new Error('css load failed: ' + href)) })
        ;(document.head || document.documentElement).appendChild(link)
      })
    }

    function loadScript(src) {
      return new Promise(function (resolve, reject) {
        var s = document.createElement('script')
        s.src = src
        s.async = false
        s.addEventListener('load', function () { resolve() })
        s.addEventListener('error', function () { reject(new Error('script load failed: ' + src)) })
        ;(document.head || document.documentElement).appendChild(s)
      })
    }

    function ensureSplashEngine(manualOnly) {
      if (typeof window !== 'undefined' && window.__DSH_WHALE_SPLASH_API__) {
        return Promise.resolve(window.__DSH_WHALE_SPLASH_API__)
      }
      if (enginePromise) return enginePromise
      if (manualOnly) {
        try { window.__DSH_WHALE_SPLASH_MANUAL_ONLY__ = true } catch (e) {}
      }
      enginePromise = Promise.all([
        loadCss(ROUTE_BASE + '/splash.css'),
        loadScript(ROUTE_BASE + '/splash.js')
      ]).then(function () {
        if (!window.__DSH_WHALE_SPLASH_API__) {
          throw new Error('splash engine did not initialize')
        }
        return window.__DSH_WHALE_SPLASH_API__
      }).catch(function (err) {
        enginePromise = null
        throw err
      })
      return enginePromise
    }

    /* ── Embedded Live Adaptive Preview Component ─────────────────────────── */
    function LivePreview(props) {
      var draft = props.draft
      var stageRef = react.useRef(null)
      var ctrlRef = react.useRef(null)
      var [previewMode, setPreviewMode] = react.useState('text') // 'text' | 'whale' | 'play'
      var [viewportText, setViewportText] = react.useState('')

      react.useEffect(function () {
        function updateVp() {
          if (typeof window === 'undefined') return
          setViewportText(window.innerWidth + ' × ' + window.innerHeight)
        }
        updateVp()
        window.addEventListener('resize', updateVp)
        return function () { window.removeEventListener('resize', updateVp) }
      }, [])

      react.useEffect(function () {
        var cancelled = false
        ensureSplashEngine(true).then(function (api) {
          if (cancelled || !stageRef.current) return
          if (ctrlRef.current) {
            ctrlRef.current.destroy()
            ctrlRef.current = null
          }
          var initialSec = previewMode === 'text' ? 5.15 : (previewMode === 'whale' ? 7.55 : undefined)
          ctrlRef.current = api.mountPreview(stageRef.current, draft, {
            loop: previewMode === 'play',
            initialSec: initialSec
          })
        }).catch(function () { /* ignore in offline/headless fallback */ })

        return function () {
          cancelled = true
          if (ctrlRef.current) {
            ctrlRef.current.destroy()
            ctrlRef.current = null
          }
        }
      }, [previewMode])

      react.useEffect(function () {
        if (ctrlRef.current) {
          ctrlRef.current.update(draft)
          if (previewMode === 'text') ctrlRef.current.scrub(5.15)
          else if (previewMode === 'whale') ctrlRef.current.scrub(7.55)
        }
      }, [draft.text, draft.font, draft.customFont, draft.fontSize, draft.speed, previewMode])

      return h('div', { className: '__dws_group' },
        h('div', { className: '__dws_previewBar' },
          h('div', { className: '__dws_groupTitle' }, '实时自适应预览'),
          h('div', { className: '__dws_chips' },
            h('button', {
              type: 'button',
              className: '__dws_chip' + (previewMode === 'text' ? ' __dws_chipActive' : ''),
              onClick: function () { setPreviewMode('text') }
            }, '文字效果'),
            h('button', {
              type: 'button',
              className: '__dws_chip' + (previewMode === 'whale' ? ' __dws_chipActive' : ''),
              onClick: function () { setPreviewMode('whale') }
            }, '蓝鲸 Logo'),
            h('button', {
              type: 'button',
              className: '__dws_chip' + (previewMode === 'play' ? ' __dws_chipActive' : ''),
              onClick: function () { setPreviewMode('play') }
            }, '动态播放')
          )
        ),
        h('div', { className: '__dws_previewBox' },
          h('div', { className: '__dws_previewStage', ref: stageRef })
        ),
        h('div', { className: '__dws_previewBar' },
          h('span', { className: '__dws_hint' },
            '自适应宿主窗口尺寸（当前 ' + (viewportText || '自动探测') + '），禁止强制全屏，缩放窗口不裁切不变形。'
          ),
          h('button', {
            type: 'button',
            className: '__dws_btn',
            onClick: props.onReplayHost
          }, '在当前窗口完整预览')
        )
      )
    }

    /* ── Main Settings Panel ──────────────────────────────────────────────── */
    function readInjectedVersion() {
      try {
        return window.__DSH_WHALE_SPLASH_VERSION__ ? String(window.__DSH_WHALE_SPLASH_VERSION__) : ''
      } catch (e) { return '' }
    }

    function Panel() {
      var [draft, setDraft] = react.useState(null)
      var [file, setFile] = react.useState('')
      var [version, setVersion] = react.useState(readInjectedVersion)
      var [error, setError] = react.useState(null)
      var [notice, setNotice] = react.useState(null)
      var [busy, setBusy] = react.useState(false)

      function load() {
        setError(null)
        return fetchJson(API, { headers: { Accept: 'application/json' } })
          .then(function (j) {
            if (!j || j.ok !== true) throw new Error((j && j.error) || 'load failed')
            setDraft(Object.assign({}, DEFAULTS, j.config))
            setFile(j.file || '')
            if (j.version) setVersion(String(j.version))
          })
          .catch(function (e) {
            setError('读取配置失败：' + String(e && e.message ? e.message : e))
          })
      }

      react.useEffect(function () { return installSettingsCss() }, [])
      react.useEffect(function () { load() }, [])

      function setField(key, value) {
        setNotice(null)
        setDraft(function (prev) {
          var next = Object.assign({}, prev)
          next[key] = value
          return next
        })
      }

      function save() {
        if (!draft) return
        setBusy(true); setNotice(null); setError(null)
        fetchJson(API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ patch: draft })
        })
          .then(function (j) {
            if (!j || j.ok !== true) throw new Error((j && j.error) || 'save failed')
            setDraft(Object.assign({}, DEFAULTS, j.config))
            try { window.__DSH_WHALE_SPLASH__ = j.config } catch (e) {}
            setNotice('设置已保存，下次启动 DeepSeek Harness 立即生效。')
          })
          .catch(function (e) {
            setError('保存失败：' + String(e && e.message ? e.message : e))
          })
          .then(function () { setBusy(false) })
      }

      function reset() {
        setBusy(true); setNotice(null); setError(null)
        fetchJson(API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'reset' })
        })
          .then(function (j) {
            if (!j || j.ok !== true) throw new Error((j && j.error) || 'reset failed')
            setDraft(Object.assign({}, DEFAULTS, j.config))
            try { window.__DSH_WHALE_SPLASH__ = j.config } catch (e) {}
            setNotice('已恢复默认设置。')
          })
          .catch(function (e) {
            setError('恢复默认失败：' + String(e && e.message ? e.message : e))
          })
          .then(function () { setBusy(false) })
      }

      function replayInHost() {
        if (!draft) return
        setError(null)
        ensureSplashEngine(true).then(function (api) {
          api.replay(draft)
        }).catch(function (e) {
          setError('预览加载失败：' + String(e && e.message ? e.message : e))
        })
      }

      var header = h('div', { className: '__dws_header' },
        h('span', { className: '__dws_version' }, 'DeepSeek 蓝鲸启动动画 · v' + (version || FALLBACK_VERSION)),
        h('span', { className: '__dws_badge' }, '宿主窗口自适应 · 非全屏')
      )

      if (!draft) {
        return h('div', { className: '__dws_root' },
          header,
          h('div', { className: '__dws_status' }, error ? error : '正在读取配置…'),
          error ? h('div', { className: '__dws_actions' },
            h('button', { type: 'button', className: '__dws_btn', onClick: load }, '重试')
          ) : null
        )
      }

      return h('div', { className: '__dws_root' },
        header,

        /* Live Adaptive Preview */
        h(LivePreview, { draft: draft, onReplayHost: replayInHost }),

        /* 1. Welcome Text Content */
        h('div', { className: '__dws_group' },
          h('div', { className: '__dws_groupTitle' }, '欢迎文字内容'),
          h('div', { className: '__dws_field' },
            h('div', { className: '__dws_labelRow' },
              h('label', { className: '__dws_label' }, '启动页显示文案'),
              h('span', { className: '__dws_hint' }, String(Array.from(draft.text || '').length) + ' / 48')
            ),
            h('input', {
              className: '__dws_input',
              type: 'text',
              maxLength: 48,
              spellCheck: false,
              value: draft.text || '',
              placeholder: '输入任意英文、中文、数字或标语…',
              onChange: function (e) { setField('text', e.target.value) }
            }),
            h('div', { className: '__dws_chips' },
              TEXT_PRESETS.map(function (preset) {
                var active = draft.text === preset
                return h('button', {
                  key: preset,
                  type: 'button',
                  className: '__dws_chip' + (active ? ' __dws_chipActive' : ''),
                  onClick: function () { setField('text', preset) }
                }, preset)
              })
            ),
            h('div', { className: '__dws_hint' },
              '在「Apple 霓虹连笔」样式下，英文单词自动生成单笔流畅连笔，内置手写笔顺支持「石墨烯」，其余汉字/符号自动匹配流光柔光渲染。'
            )
          )
        ),

        /* 2. Font Style & Font Size */
        h('div', { className: '__dws_group' },
          h('div', { className: '__dws_groupTitle' }, '字体样式与字号大小'),
          h('div', { className: '__dws_field' },
            h('label', { className: '__dws_label' }, '字体样式'),
            h('div', { className: '__dws_fontGrid' },
              FONT_STYLES.map(function (item) {
                var active = draft.font === item.id
                return h('button', {
                  key: item.id,
                  type: 'button',
                  className: '__dws_fontCard' + (active ? ' __dws_fontCardActive' : ''),
                  onClick: function () { setField('font', item.id) }
                },
                  h('span', { className: '__dws_fontTitle' }, item.title),
                  h('span', { className: '__dws_fontDesc' }, item.desc)
                )
              })
            )
          ),
          draft.font === 'custom' ? h('div', { className: '__dws_field' },
            h('label', { className: '__dws_label' }, '自定义本机字体名称'),
            h('input', {
              className: '__dws_input',
              type: 'text',
              maxLength: 64,
              spellCheck: false,
              value: draft.customFont || '',
              placeholder: '例如：KaiTi、Microsoft YaHei、PingFang SC、Consolas',
              onChange: function (e) { setField('customFont', e.target.value) }
            }),
            h('div', { className: '__dws_hint' }, '填写系统中已安装的字体名称；留空时自动回退系统无衬线字体。')
          ) : null,

          h('div', { className: '__dws_field' },
            h('div', { className: '__dws_labelRow' },
              h('label', { className: '__dws_label' }, '字号大小'),
              h('span', { className: '__dws_valPill' }, String(Math.round(Number(draft.fontSize) || 96)) + ' px')
            ),
            h('div', { className: '__dws_row' },
              h('input', {
                className: '__dws_range',
                type: 'range',
                min: 40,
                max: 160,
                step: 2,
                value: Number(draft.fontSize) || 96,
                onChange: function (e) { setField('fontSize', Number(e.target.value)) }
              })
            ),
            h('div', { className: '__dws_chips' },
              SIZE_PRESETS.map(function (sp) {
                var active = Math.round(Number(draft.fontSize) || 96) === sp.value
                return h('button', {
                  key: sp.value,
                  type: 'button',
                  className: '__dws_chip' + (active ? ' __dws_chipActive' : ''),
                  onClick: function () { setField('fontSize', sp.value) }
                }, sp.label)
              })
            ),
            h('div', { className: '__dws_hint' },
              '范围 40px ~ 160px（默认 96px）。遇到较窄或较小的宿主启动窗口时会自动按安全区等比收敛，杜绝文字裁切与变形。'
            )
          )
        ),

        /* 3. Playback Behavior */
        h('div', { className: '__dws_group' },
          h('div', { className: '__dws_groupTitle' }, '播放与行为'),
          h('label', { className: '__dws_check' },
            h('input', {
              type: 'checkbox',
              checked: !!draft.enabled,
              onChange: function (e) { setField('enabled', e.target.checked) }
            }),
            h('span', { className: '__dws_checkText' },
              h('span', null, '启用蓝鲸启动动画'),
              h('span', { className: '__dws_hint' }, '关闭后直接进入 DeepSeek Harness 主界面。')
            )
          ),
          h('div', { className: '__dws_two' },
            h('div', { className: '__dws_field' },
              h('label', { className: '__dws_label' }, '播放时机'),
              h('select', {
                className: '__dws_select',
                value: draft.mode || 'session',
                onChange: function (e) { setField('mode', e.target.value) }
              },
                h('option', { value: 'session' }, '每次启动 / 会话播放一次'),
                h('option', { value: 'always' }, '每次打开或刷新都播放'),
                h('option', { value: 'daily' }, '每天首次打开播放一次')
              )
            ),
            h('div', { className: '__dws_field' },
              h('div', { className: '__dws_labelRow' },
                h('label', { className: '__dws_label' }, '动画倍速'),
                h('span', { className: '__dws_valPill' }, Number(draft.speed || 1).toFixed(2) + '×')
              ),
              h('input', {
                className: '__dws_range',
                type: 'range',
                min: 0.5,
                max: 2.0,
                step: 0.05,
                value: Number(draft.speed) || 1,
                onChange: function (e) { setField('speed', Number(e.target.value)) }
              })
            )
          ),
          h('label', { className: '__dws_check' },
            h('input', {
              type: 'checkbox',
              checked: !!draft.allowSkip,
              onChange: function (e) { setField('allowSkip', e.target.checked) }
            }),
            h('span', { className: '__dws_checkText' },
              h('span', null, '允许点击画面或按 Esc / 空格跳过'),
              h('span', { className: '__dws_hint' }, '右上角显示半透明跳过按钮，随时直达主界面。')
            )
          ),
          file ? h('div', { className: '__dws_hint' }, '配置文件位置：' + file) : null
        ),

        /* Action Buttons */
        h('div', { className: '__dws_actions' },
          h('button', {
            type: 'button',
            className: '__dws_btn __dws_btnPrimary',
            disabled: busy,
            onClick: save
          }, busy ? '保存中…' : '保存设置'),
          h('button', {
            type: 'button',
            className: '__dws_btn',
            disabled: busy,
            onClick: reset
          }, '恢复默认'),
          h('button', {
            type: 'button',
            className: '__dws_btn',
            disabled: busy,
            onClick: load
          }, '放弃修改'),
          notice ? h('span', { className: '__dws_ok' }, notice) : null,
          error ? h('span', { className: '__dws_err' }, error) : null
        )
      )
    }

    /* ── Desktop Client Self-Boot Fallback (if tapIndex was bypassed) ─────── */
    function readStore(storeName, key) {
      try {
        var s = window[storeName]
        return s ? s.getItem(key) : null
      } catch (e) { return null }
    }

    function writeStore(storeName, key, val) {
      try {
        var s = window[storeName]
        if (s) s.setItem(key, val)
      } catch (e) {}
    }

    function localDayKey() {
      var d = new Date()
      function two(n) { return n < 10 ? '0' + n : String(n) }
      return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate())
    }

    function prefersReducedMotion() {
      try {
        return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
          && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      } catch (e) { return false }
    }

    function fetchConfigWithRetry() {
      return fetchJson(API, { headers: { Accept: 'application/json' } })
        .then(function (j) { return j && j.ok === true ? j.config : null })
        .catch(function () {
          return new Promise(function (resolve) {
            setTimeout(function () {
              fetchJson(API, { headers: { Accept: 'application/json' } })
                .then(function (j) { resolve(j && j.ok === true ? j.config : null) })
                .catch(function () { resolve(null) })
            }, 450)
          })
        })
    }

    function selfBoot() {
      try {
        if (typeof window === 'undefined' || typeof document === 'undefined' || !document.body) return
        if (window.__DSH_WHALE_SPLASH_BOOT__) return
        if (window.__DSH_WHALE_SPLASH__) return
        if (window.__DSH_WHALE_SPLASH_FAILED__ === true) return
        if (document.getElementById('dsh-whale-splash-root')) return
        window.__DSH_WHALE_SPLASH_BOOT__ = 'client'

        fetchConfigWithRetry()
          .then(function (cfg) {
            if (!cfg || typeof cfg !== 'object') {
              try { window.__DSH_WHALE_SPLASH_BOOT__ = undefined } catch (e) {}
              return
            }
            cfg = Object.assign({}, DEFAULTS, cfg)
            window.__DSH_WHALE_SPLASH__ = cfg
            if (!cfg.enabled) return
            if (prefersReducedMotion()) return
            var today = localDayKey()
            if (cfg.mode === 'session' && readStore('sessionStorage', 'dsh-whale-welcome-splash:shown') === '1') return
            if (cfg.mode === 'daily' && readStore('localStorage', 'dsh-whale-welcome-splash:day') === today) return

            return ensureSplashEngine(true).then(function (api) {
              api.replay(cfg, {
                onFirstFrame: function () {
                  if (cfg.mode === 'session') writeStore('sessionStorage', 'dsh-whale-welcome-splash:shown', '1')
                  if (cfg.mode === 'daily') writeStore('localStorage', 'dsh-whale-welcome-splash:day', localDayKey())
                }
              })
            })
          })
          .catch(function () { /* never disturb host boot */ })
      } catch (e) { /* never disturb host boot */ }
    }

    /* ── Cordis Client Entry (Dynamic-Safe Slot Mounting) ─────────────────── */
    function mountSettings(ready) {
      if (!ready || !ready.slots || typeof ready.slots.register !== 'function') return
      var register = function () {
        try {
          if (typeof ready.slots.inject === 'function') {
            return ready.slots.inject('settings.section', function () {
              return ready.slots.register(
                { name: 'settings.section', id: 'whale-welcome-splash', order: 27, label: '蓝鲸启动动画' },
                Panel
              )
            })
          }
          return ready.slots.register(
            { name: 'settings.section', id: 'whale-welcome-splash', order: 27, label: '蓝鲸启动动画' },
            Panel
          )
        } catch (err) {
          return undefined
        }
      }
      if (typeof ready.effect === 'function') {
        ready.effect(register, 'dsh-whale-welcome-splash: settings')
      } else {
        register()
      }
    }

    function apply(ctx) {
      try {
        if (ctx && typeof ctx.effect === 'function') {
          ctx.effect(installSettingsCss, 'dsh-whale-welcome-splash: css')
        } else {
          installSettingsCss()
        }
      } catch (e) {}

      selfBoot()

      try {
        if (ctx && typeof ctx.inject === 'function') {
          ctx.inject(['slots'], mountSettings)
          return
        }
        if (ctx && ctx.slots) {
          mountSettings(ctx)
        }
      } catch (e) {}
    }

    exports.apply = apply
    exports.Panel = Panel
    return module.exports
  }
})
