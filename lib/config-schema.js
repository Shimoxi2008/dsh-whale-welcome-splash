/**
 * Shared configuration schema, defaults, and strict normalization for
 * dsh-whale-welcome-splash (used by Host lib/index.js and tests).
 */

export const DEFAULTS = Object.freeze({
  enabled: true,
  mode: 'session',            // 'always' | 'session' | 'daily'
  text: 'Welcome DeepSeek',   // Custom welcome text (Latin cursive / CJK / Unicode)
  font: 'cursive-vector',     // 'cursive-vector' | 'calligraphy' | 'modern' | 'serif' | 'mono' | 'custom'
  customFont: '',             // Custom system font family when font === 'custom'
  fontSize: 96,               // Base font size in px (40..160), auto-clamped to host viewport safe area
  speed: 1,                   // Playback speed multiplier (0.5..2.0)
  allowSkip: true             // Allow skipping via click / Esc / Space / skip button
})

export const FONT_OPTIONS = Object.freeze([
  'cursive-vector',
  'calligraphy',
  'modern',
  'serif',
  'mono',
  'custom'
])

export const MODE_OPTIONS = Object.freeze([
  'session',
  'always',
  'daily'
])

export const RANGES = Object.freeze({
  fontSize: [40, 160],
  speed: [0.5, 2.0]
})

function clampNumber(value, lo, hi, fallback) {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(hi, Math.max(lo, n))
}

export function normalizeConfig(input) {
  const src = input && typeof input === 'object' ? input : {}
  const out = { ...DEFAULTS }

  if ('enabled' in src && src.enabled !== undefined && src.enabled !== null) {
    out.enabled = src.enabled === true || src.enabled === 'true' || src.enabled === 1 || src.enabled === '1'
  }

  if ('allowSkip' in src && src.allowSkip !== undefined && src.allowSkip !== null) {
    out.allowSkip = src.allowSkip === true || src.allowSkip === 'true' || src.allowSkip === 1 || src.allowSkip === '1'
  }

  if (typeof src.mode === 'string' && MODE_OPTIONS.includes(src.mode)) {
    out.mode = src.mode
  }

  if (typeof src.text === 'string') {
    const trimmed = Array.from(src.text.replace(/[\r\n\t]+/g, ' ').trim()).slice(0, 48).join('')
    out.text = trimmed || DEFAULTS.text
  }

  if (typeof src.font === 'string' && FONT_OPTIONS.includes(src.font)) {
    out.font = src.font
  }

  if (typeof src.customFont === 'string') {
    out.customFont = src.customFont.replace(/["\\<>]/g, '').trim().slice(0, 64)
  }

  if ('fontSize' in src && src.fontSize !== undefined && src.fontSize !== null) {
    out.fontSize = Math.round(clampNumber(src.fontSize, RANGES.fontSize[0], RANGES.fontSize[1], DEFAULTS.fontSize))
  }

  if ('speed' in src && src.speed !== undefined && src.speed !== null) {
    out.speed = Math.round(clampNumber(src.speed, RANGES.speed[0], RANGES.speed[1], DEFAULTS.speed) * 20) / 20
  }

  return out
}
