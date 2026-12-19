/* ============================================================================
 * dsh-whale-welcome-splash — Host-Adaptive DeepSeek Whale Splash Engine
 * ----------------------------------------------------------------------------
 * Zero-dependency HTML5 Canvas startup animation engine for DeepSeek Harness
 * Desktop & Web.
 *
 * Design guarantees:
 *   1. Custom welcome text, 6 font styles (+ custom local font), and fontSize
 *      (40..160px) applied cleanly in both cursive-vector and typography modes.
 *   2. Strictly adapts to the host application startup viewport / container
 *      via ResizeObserver + getBoundingClientRect() — NEVER forces fullscreen.
 *   3. Isotropic 1:1 aspect ratio scaling and hard safe-area bounding clamps
 *      prevent clipping or distortion across compact, portrait, standard, and
 *      ultra-wide desktop windows.
 * ========================================================================== */
(function (globalScope) {
  'use strict'

  var ROOT_ID = 'dsh-whale-splash-root'
  var MAX_STAGE_PIXELS = 2400000
  var MIN_RENDER_DPR = 0.5
  var MAX_RENDER_DPR = 2
  var SANS_FALLBACK = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif'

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

  var FONT_PRESETS = {
    calligraphy: { weight: '400', style: 'italic', family: '"Segoe Script", "Brush Script MT", "Snell Roundhand", "STKaiti", "KaiTi", cursive' },
    modern:      { weight: '200', style: 'normal', family: '"SF Pro Display", "Segoe UI Light", "PingFang SC", "Microsoft YaHei UI", sans-serif' },
    serif:       { weight: '400', style: 'italic', family: '"Georgia", "Playfair Display", "Songti SC", "STSong", "SimSun", serif' },
    mono:        { weight: '300', style: 'normal', family: '"JetBrains Mono", "Cascadia Code", "Fira Code", "Consolas", "Microsoft YaHei", monospace' }
  }

  var TIMING = {
    blackIntro:  0.42,
    writeEnd:    5.25,
    ribbonEnd:   6.25,
    logoDrawEnd: 7.05,
    logoFillEnd: 7.85,
    rippleEnd:   9.35,
    blackoutEnd: 9.65
  }

  var STROKE_PALETTE = [
    [0.00, [244, 233, 182]],
    [0.14, [152, 228, 224]],
    [0.30, [136, 186, 248]],
    [0.46, [182, 146, 244]],
    [0.60, [238, 150, 196]],
    [0.74, [246, 180, 138]],
    [0.86, [243, 226, 156]],
    [0.95, [142, 226, 232]],
    [1.00, [174, 214, 255]]
  ]

  var RIPPLE_COLORS = [
    '#C4D4FF',
    '#8EA8FF',
    '#5B78FF',
    '#8692FF',
    '#5EC2FF',
    '#7EE4F0',
    '#BCEEFF'
  ]

  // =========================================================================
  // 1. CURSIVE SINGLE-STROKE GLYPH LIBRARY & CALLIGRAPHIC CJK STROKES
  // =========================================================================
  var GLYPHS = {
    'W': {
      w: 118, entry: [6, -108], exit: [116, -14],
      pts: [
        [0, -98, 0.72], [8, -126, 0.92], [17, -120, 1.0],
        [23, -64, 1.08], [30, -8, 1.05], [40, 2, 0.96], [51, -14, 0.92],
        [59, -74, 0.96], [66, -122, 0.98], [72, -118, 1.02],
        [77, -62, 1.08], [84, -8, 1.05], [93, 2, 0.96], [104, -14, 0.92],
        [112, -74, 0.96], [118, -126, 0.94], [122, -124, 0.82],
        [117, -76, 0.72], [111, -24, 0.68], [116, -12, 0.65]
      ]
    },
    'C': {
      w: 76, entry: [16, -86], exit: [76, -14],
      pts: [
        [16, -86, 0.52], [36, -124, 0.78], [58, -134, 0.98], [68, -120, 0.95],
        [54, -130, 0.98], [28, -114, 1.06], [11, -68, 1.12],
        [13, -20, 1.08], [32, 2, 1.02], [58, -3, 0.92], [76, -14, 0.8]
      ]
    },
    'H': {
      w: 90, entry: [8, -106], exit: [90, -14],
      pts: [
        [4, -106, 0.78], [18, -132, 0.96], [24, -120, 1.04],
        [18, -58, 1.1], [14, -4, 1.02], [20, -14, 0.76],
        [36, -64, 0.72], [58, -66, 0.76], [70, -126, 0.94],
        [74, -124, 1.02], [68, -62, 1.08], [66, -6, 1.02], [78, 0, 0.92], [90, -14, 0.8]
      ]
    },
    'A': {
      w: 84, entry: [6, -10], exit: [84, -14],
      pts: [
        [4, -8, 0.82], [22, -62, 0.94], [44, -130, 1.04], [50, -126, 1.06],
        [56, -64, 1.08], [64, -6, 1.02], [72, -16, 0.82],
        [54, -46, 0.72], [24, -46, 0.72], [44, -34, 0.76], [70, -12, 0.82], [84, -14, 0.78]
      ]
    },
    'B': {
      w: 78, entry: [8, -108], exit: [78, -14],
      pts: [
        [8, -108, 0.8], [20, -130, 1.0], [16, -66, 1.08], [12, -4, 1.02],
        [18, -66, 0.8], [40, -128, 0.96], [64, -118, 1.02], [62, -84, 0.98],
        [36, -66, 0.88], [64, -52, 1.04], [66, -16, 1.05], [40, 2, 0.98],
        [24, -6, 0.85], [56, -4, 0.82], [78, -14, 0.78]
      ]
    },
    'D': {
      w: 84, entry: [12, -120], exit: [84, -14],
      pts: [
        [12, -120, 0.85], [22, -130, 1.0], [18, -66, 1.08], [12, -4, 1.02],
        [36, 2, 1.02], [68, -22, 1.08], [72, -82, 1.06], [48, -128, 0.96],
        [22, -116, 0.84], [48, -18, 0.76], [70, -6, 0.84], [84, -14, 0.78]
      ]
    },
    'E': {
      w: 74, entry: [54, -122], exit: [74, -14],
      pts: [
        [56, -122, 0.85], [34, -132, 0.98], [18, -108, 1.04], [24, -74, 0.98],
        [48, -68, 0.9], [20, -64, 0.96], [10, -30, 1.08], [26, 2, 1.02],
        [56, -2, 0.92], [74, -14, 0.8]
      ]
    },
    'F': {
      w: 72, entry: [14, -116], exit: [72, -14],
      pts: [
        [14, -116, 0.82], [44, -132, 0.98], [68, -124, 0.92], [42, -126, 0.92],
        [26, -74, 1.06], [18, -8, 1.02], [24, -56, 0.78], [56, -62, 0.82],
        [42, -24, 0.74], [58, -6, 0.82], [72, -14, 0.78]
      ]
    },
    'G': {
      w: 92, entry: [16, -86], exit: [92, -14],
      pts: [
        [16, -86, 0.52], [38, -124, 0.78], [62, -134, 0.98], [74, -120, 0.94],
        [56, -130, 0.98], [26, -114, 1.06], [10, -66, 1.12],
        [12, -18, 1.08], [32, 2, 1.04], [60, -4, 1.02],
        [72, -48, 0.96], [46, -50, 0.88], [72, -48, 0.94],
        [70, -10, 0.98], [80, -3, 0.88], [92, -14, 0.80]
      ]
    },
    'I': {
      w: 54, entry: [16, -120], exit: [54, -14],
      pts: [
        [14, -120, 0.82], [38, -130, 0.98], [32, -74, 1.06],
        [24, -10, 1.04], [14, 0, 0.94], [38, -2, 0.88], [54, -14, 0.8]
      ]
    },
    'J': {
      w: 64, entry: [22, -122], exit: [64, -14],
      pts: [
        [20, -122, 0.82], [46, -132, 0.98], [44, -68, 1.08], [38, 14, 1.04],
        [20, 32, 0.94], [10, 16, 0.88], [26, -6, 0.84], [50, -12, 0.8], [64, -14, 0.78]
      ]
    },
    'K': {
      w: 82, entry: [12, -118], exit: [82, -14],
      pts: [
        [12, -118, 0.84], [24, -130, 1.0], [18, -64, 1.08], [14, -4, 1.02],
        [22, -56, 0.76], [64, -122, 0.94], [30, -64, 0.92],
        [48, -32, 1.04], [66, -2, 1.0], [82, -14, 0.8]
      ]
    },
    'L': {
      w: 72, entry: [42, -124], exit: [72, -14],
      pts: [
        [42, -124, 0.86], [28, -132, 0.98], [20, -82, 1.08], [14, -14, 1.06],
        [22, 2, 1.0], [48, -2, 0.94], [72, -14, 0.82]
      ]
    },
    'M': {
      w: 112, entry: [6, -14], exit: [112, -14],
      pts: [
        [6, -14, 0.8], [18, -76, 0.98], [30, -128, 1.04], [38, -70, 1.06],
        [48, -12, 1.0], [64, -76, 0.98], [80, -128, 1.04],
        [86, -66, 1.08], [92, -6, 1.02], [102, 0, 0.92], [112, -14, 0.8]
      ]
    },
    'N': {
      w: 92, entry: [6, -14], exit: [92, -14],
      pts: [
        [6, -14, 0.8], [18, -74, 0.98], [28, -128, 1.04], [48, -62, 1.08],
        [66, -6, 1.04], [76, -68, 0.96], [84, -126, 0.94],
        [80, -56, 0.8], [82, -10, 0.82], [92, -14, 0.78]
      ]
    },
    'O': {
      w: 84, entry: [46, -128], exit: [84, -14],
      pts: [
        [48, -128, 0.92], [22, -112, 1.06], [10, -58, 1.1], [24, -4, 1.04],
        [56, -4, 1.04], [74, -56, 1.06], [64, -114, 0.98], [46, -126, 0.88],
        [58, -86, 0.74], [72, -16, 0.78], [84, -14, 0.78]
      ]
    },
    'P': {
      w: 76, entry: [12, -118], exit: [76, -14],
      pts: [
        [12, -118, 0.84], [24, -130, 1.0], [18, -64, 1.08], [14, -4, 1.02],
        [20, -68, 0.78], [36, -126, 0.96], [64, -114, 1.04], [62, -74, 1.0],
        [32, -62, 0.88], [52, -22, 0.76], [76, -14, 0.78]
      ]
    },
    'Q': {
      w: 88, entry: [46, -128], exit: [88, -14],
      pts: [
        [48, -128, 0.92], [20, -110, 1.06], [10, -56, 1.1], [24, -4, 1.04],
        [56, -6, 1.04], [72, -58, 1.06], [60, -118, 0.96],
        [42, -36, 0.82], [62, -4, 0.98], [76, 4, 0.92], [88, -14, 0.8]
      ]
    },
    'R': {
      w: 84, entry: [12, -118], exit: [84, -14],
      pts: [
        [12, -118, 0.84], [24, -130, 1.0], [18, -64, 1.08], [14, -4, 1.02],
        [20, -72, 0.78], [38, -126, 0.96], [64, -114, 1.04], [60, -76, 0.98],
        [32, -64, 0.9], [52, -32, 1.04], [68, -2, 1.0], [84, -14, 0.8]
      ]
    },
    'S': {
      w: 74, entry: [14, -18], exit: [74, -14],
      pts: [
        [14, -16, 0.82], [38, -66, 0.94], [54, -122, 0.98], [42, -132, 0.96],
        [24, -110, 1.02], [44, -64, 1.06], [60, -26, 1.08], [42, 2, 1.02],
        [18, -6, 0.92], [46, -4, 0.86], [74, -14, 0.8]
      ]
    },
    'T': {
      w: 76, entry: [10, -124], exit: [76, -14],
      pts: [
        [8, -124, 0.84], [40, -132, 1.0], [72, -124, 0.94], [44, -126, 0.92],
        [34, -68, 1.08], [26, -8, 1.04], [46, -4, 0.88], [76, -14, 0.8]
      ]
    },
    'U': {
      w: 88, entry: [10, -116], exit: [88, -14],
      pts: [
        [10, -116, 0.84], [18, -126, 0.98], [16, -54, 1.08], [26, -4, 1.04],
        [48, 0, 0.98], [66, -34, 0.96], [74, -122, 0.98],
        [70, -56, 1.04], [72, -6, 1.0], [88, -14, 0.8]
      ]
    },
    'V': {
      w: 84, entry: [10, -118], exit: [84, -14],
      pts: [
        [8, -118, 0.84], [18, -126, 0.98], [30, -56, 1.08], [44, 0, 1.04],
        [62, -58, 0.98], [76, -126, 0.94], [74, -60, 0.78], [74, -14, 0.78], [84, -14, 0.78]
      ]
    },
    'X': {
      w: 82, entry: [10, -118], exit: [82, -14],
      pts: [
        [10, -118, 0.86], [38, -66, 1.06], [64, -4, 1.02], [44, -46, 0.76],
        [68, -122, 0.94], [38, -66, 0.96], [14, -6, 0.98], [48, -4, 0.84], [82, -14, 0.8]
      ]
    },
    'Y': {
      w: 82, entry: [10, -116], exit: [82, -14],
      pts: [
        [10, -116, 0.84], [20, -124, 0.98], [24, -62, 1.06], [42, -52, 0.98],
        [66, -122, 0.98], [58, -50, 1.06], [44, 24, 1.02], [28, 36, 0.92],
        [24, 16, 0.86], [54, -8, 0.82], [82, -14, 0.78]
      ]
    },
    'Z': {
      w: 78, entry: [14, -122], exit: [78, -14],
      pts: [
        [14, -122, 0.86], [44, -130, 1.0], [68, -122, 0.96],
        [40, -64, 1.06], [12, -4, 1.02], [44, 0, 0.98], [78, -14, 0.82]
      ]
    },
    'a': {
      w: 58, entry: [0, -14], exit: [58, -14],
      pts: [
        [0, -14, 0.78], [16, -44, 0.84], [36, -60, 0.94], [42, -52, 0.92],
        [24, -62, 0.98], [9, -44, 1.06], [8, -14, 1.06], [20, 2, 1.0],
        [36, -10, 0.94], [45, -42, 0.96], [46, -58, 0.94],
        [43, -24, 1.04], [46, -2, 0.98], [58, -14, 0.8]
      ]
    },
    'b': {
      w: 56, entry: [0, -14], exit: [56, -24],
      pts: [
        [0, -14, 0.78], [18, -56, 0.86], [34, -114, 0.92], [32, -136, 0.92],
        [22, -134, 0.98], [14, -92, 1.06], [12, -26, 1.08], [22, 2, 1.02],
        [42, -4, 1.0], [48, -32, 0.96], [38, -44, 0.86], [56, -24, 0.8]
      ]
    },
    'c': {
      w: 50, entry: [0, -14], exit: [50, -14],
      pts: [
        [0, -14, 0.78], [16, -44, 0.84], [36, -60, 0.94], [44, -54, 0.9],
        [26, -62, 0.98], [10, -44, 1.06], [9, -16, 1.06],
        [22, 2, 1.0], [38, -2, 0.9], [50, -14, 0.8]
      ]
    },
    'd': {
      w: 58, entry: [0, -14], exit: [58, -14],
      pts: [
        [0, -14, 0.78], [16, -44, 0.84], [36, -60, 0.94], [42, -52, 0.92],
        [24, -62, 0.98], [9, -44, 1.06], [8, -14, 1.06], [20, 2, 1.0],
        [36, -12, 0.94], [46, -72, 0.98], [52, -132, 0.98], [46, -128, 1.02],
        [42, -62, 1.06], [44, -4, 1.0], [58, -14, 0.8]
      ]
    },
    'e': {
      w: 52, entry: [0, -14], exit: [52, -14],
      pts: [
        [0, -14, 0.78], [22, -30, 0.86], [40, -50, 0.92], [38, -62, 0.96],
        [22, -63, 1.0], [9, -46, 1.06], [9, -18, 1.06],
        [22, 2, 1.0], [39, -2, 0.9], [52, -14, 0.8]
      ]
    },
    'f': {
      w: 50, entry: [0, -14], exit: [50, -14],
      pts: [
        [0, -14, 0.76], [16, -58, 0.86], [34, -120, 0.94], [30, -136, 0.92],
        [20, -126, 1.0], [18, -44, 1.08], [16, 28, 1.02], [26, 36, 0.92],
        [32, 14, 0.86], [22, -18, 0.82], [38, -18, 0.8], [50, -14, 0.78]
      ]
    },
    'g': {
      w: 58, entry: [0, -14], exit: [58, -14],
      pts: [
        [0, -14, 0.78], [16, -44, 0.84], [36, -60, 0.94], [42, -52, 0.92],
        [24, -62, 0.98], [9, -44, 1.06], [9, -14, 1.06], [22, 0, 1.0],
        [38, -14, 0.94], [44, -52, 0.96], [42, 4, 1.04], [34, 42, 0.98],
        [18, 44, 0.92], [14, 24, 0.88], [32, -2, 0.84], [58, -14, 0.8]
      ]
    },
    'h': {
      w: 58, entry: [0, -14], exit: [58, -14],
      pts: [
        [0, -14, 0.78], [16, -62, 0.86], [32, -120, 0.92], [28, -136, 0.92],
        [18, -126, 1.0], [12, -58, 1.08], [12, -4, 1.02],
        [18, -34, 0.86], [32, -58, 0.96], [44, -52, 1.02],
        [44, -22, 1.04], [46, -2, 0.98], [58, -14, 0.8]
      ]
    },
    'i': {
      w: 34, entry: [0, -14], exit: [34, -14],
      pts: [
        [0, -14, 0.78], [12, -38, 0.88], [20, -58, 0.96],
        [17, -30, 1.06], [19, -2, 1.0], [34, -14, 0.82]
      ]
    },
    'j': {
      w: 38, entry: [0, -14], exit: [38, -14],
      pts: [
        [0, -14, 0.78], [14, -40, 0.88], [24, -58, 0.96],
        [22, 4, 1.06], [16, 40, 0.98], [4, 38, 0.9], [4, 20, 0.86],
        [20, -4, 0.82], [38, -14, 0.8]
      ]
    },
    'k': {
      w: 56, entry: [0, -14], exit: [56, -14],
      pts: [
        [0, -14, 0.78], [16, -64, 0.86], [32, -120, 0.92], [26, -136, 0.92],
        [16, -124, 1.0], [12, -58, 1.08], [12, -4, 1.02],
        [20, -42, 0.86], [40, -58, 0.96], [44, -42, 0.96], [24, -30, 0.9],
        [38, -14, 1.02], [44, -2, 0.98], [56, -14, 0.8]
      ]
    },
    'l': {
      w: 44, entry: [0, -14], exit: [44, -14],
      pts: [
        [0, -14, 0.78], [16, -62, 0.88], [32, -118, 0.94], [30, -136, 0.94],
        [20, -132, 1.0], [13, -84, 1.08], [13, -18, 1.08],
        [22, 2, 1.0], [34, -2, 0.9], [44, -14, 0.8]
      ]
    },
    'm': {
      w: 96, entry: [0, -24], exit: [96, -14],
      pts: [
        [0, -24, 0.82], [8, -54, 0.94], [18, -58, 0.98], [20, -28, 1.06], [18, -4, 1.0],
        [24, -34, 0.84], [38, -58, 0.96], [49, -54, 1.0], [50, -26, 1.06], [48, -4, 1.0],
        [54, -34, 0.84], [68, -58, 0.96], [79, -54, 1.0], [80, -24, 1.06],
        [82, -2, 0.98], [96, -14, 0.8]
      ]
    },
    'n': {
      w: 64, entry: [0, -20], exit: [64, -14],
      pts: [
        [0, -20, 0.8], [10, -54, 0.94], [19, -58, 0.98], [20, -28, 1.06], [18, -4, 1.0],
        [25, -34, 0.84], [40, -58, 0.96], [50, -52, 1.0], [50, -22, 1.06],
        [52, -2, 0.98], [64, -14, 0.8]
      ]
    },
    'o': {
      w: 56, entry: [0, -14], exit: [56, -34],
      pts: [
        [0, -14, 0.78], [16, -44, 0.86], [35, -60, 0.96], [42, -52, 0.94],
        [24, -62, 1.0], [10, -44, 1.06], [10, -16, 1.06], [24, 2, 1.02],
        [42, -8, 1.0], [47, -38, 0.94], [43, -52, 0.86],
        [50, -40, 0.80], [56, -34, 0.78]
      ]
    },
    'p': {
      w: 58, entry: [0, -14], exit: [58, -14],
      pts: [
        [0, -14, 0.78], [14, -44, 0.88], [18, -62, 0.96],
        [14, -12, 1.06], [10, 40, 1.02], [14, -22, 0.84],
        [28, -58, 0.96], [46, -48, 1.04], [46, -16, 1.04],
        [24, 0, 0.96], [40, -2, 0.88], [58, -14, 0.8]
      ]
    },
    'q': {
      w: 58, entry: [0, -14], exit: [58, -14],
      pts: [
        [0, -14, 0.78], [16, -44, 0.84], [36, -60, 0.94], [42, -52, 0.92],
        [24, -62, 0.98], [9, -44, 1.06], [9, -14, 1.06], [22, 0, 1.0],
        [38, -14, 0.94], [44, -52, 0.96], [40, 42, 1.02], [48, 22, 0.88], [58, -14, 0.8]
      ]
    },
    'r': {
      w: 52, entry: [0, -14], exit: [52, -14],
      pts: [
        [0, -14, 0.78], [13, -44, 0.88], [22, -60, 0.96],
        [33, -54, 0.94], [40, -58, 0.96], [36, -24, 1.04],
        [38, -2, 0.98], [52, -14, 0.8]
      ]
    },
    's': {
      w: 48, entry: [0, -14], exit: [48, -14],
      pts: [
        [0, -14, 0.78], [16, -42, 0.88], [28, -60, 0.96], [34, -46, 1.0],
        [36, -16, 1.06], [24, 2, 1.0], [10, -4, 0.92], [28, -2, 0.86], [48, -14, 0.8]
      ]
    },
    't': {
      w: 44, entry: [0, -14], exit: [44, -14],
      pts: [
        [0, -14, 0.78], [14, -56, 0.88], [24, -108, 0.98],
        [20, -48, 1.06], [20, -4, 1.0], [32, 0, 0.92], [44, -14, 0.8]
      ]
    },
    'u': {
      w: 58, entry: [0, -14], exit: [58, -14],
      pts: [
        [0, -14, 0.78], [10, -44, 0.9], [16, -58, 0.96],
        [14, -22, 1.06], [22, 0, 1.0], [36, -14, 0.94],
        [45, -58, 0.96], [44, -22, 1.06], [46, -2, 0.98], [58, -14, 0.8]
      ]
    },
    'v': {
      w: 54, entry: [0, -14], exit: [54, -34],
      pts: [
        [0, -14, 0.78], [10, -48, 0.92], [18, -56, 0.98],
        [24, -20, 1.06], [30, 0, 1.0], [42, -26, 0.94],
        [48, -56, 0.94], [44, -40, 0.84], [54, -34, 0.8]
      ]
    },
    'w': {
      w: 80, entry: [0, -14], exit: [80, -34],
      pts: [
        [0, -14, 0.78], [10, -46, 0.9], [16, -58, 0.96], [18, -16, 1.06], [26, 0, 1.0],
        [38, -28, 0.94], [44, -56, 0.96], [46, -16, 1.06], [54, 0, 1.0],
        [68, -28, 0.94], [74, -56, 0.94], [70, -40, 0.84], [80, -34, 0.8]
      ]
    },
    'x': {
      w: 52, entry: [0, -14], exit: [52, -14],
      pts: [
        [0, -14, 0.78], [14, -50, 0.94], [26, -32, 1.02], [38, -2, 1.0],
        [26, -28, 0.78], [42, -56, 0.92], [24, -28, 0.96], [12, -2, 0.98], [32, -4, 0.84], [52, -14, 0.8]
      ]
    },
    'y': {
      w: 58, entry: [0, -14], exit: [58, -14],
      pts: [
        [0, -14, 0.78], [12, -48, 0.92], [18, -58, 0.96], [16, -18, 1.06],
        [26, 0, 1.0], [40, -24, 0.94], [46, -58, 0.96],
        [42, 4, 1.06], [34, 42, 0.98], [18, 42, 0.9], [16, 22, 0.86],
        [36, -4, 0.84], [58, -14, 0.8]
      ]
    },
    'z': {
      w: 52, entry: [0, -14], exit: [52, -14],
      pts: [
        [0, -14, 0.78], [14, -50, 0.92], [36, -58, 0.96],
        [22, -28, 1.04], [10, -2, 1.0], [34, -2, 0.94], [52, -14, 0.8]
      ]
    }
  }

  var CJK_GLYPHS = {
    '石': {
      w: 112,
      strokes: [
        [[8, -104, 0.84], [54, -109, 0.96], [102, -114, 0.90]],
        [[51, -107, 0.94], [43, -80, 0.98], [26, -42, 0.94], [6, -4, 0.68]],
        [[34, -56, 0.90], [37, -26, 0.94], [40, 2, 0.84]],
        [[35, -55, 0.82], [68, -60, 0.92], [90, -62, 0.96], [92, -56, 0.92], [88, -28, 0.94], [84, -4, 0.88]],
        [[40, -4, 0.84], [64, -6, 0.92], [87, -7, 0.86]]
      ]
    },
    '墨': {
      w: 120,
      strokes: [
        [[21, -120, 0.82], [25, -102, 0.84], [29, -84, 0.78]],
        [[21, -121, 0.76], [59, -125, 0.84], [95, -127, 0.88], [97, -121, 0.84], [93, -102, 0.86], [88, -84, 0.80]],
        [[39, -111, 0.72], [45, -101, 0.78]],
        [[79, -113, 0.74], [72, -101, 0.68]],
        [[29, -85, 0.78], [59, -88, 0.84], [88, -90, 0.78]],
        [[59, -122, 0.84], [59, -88, 0.88], [59, -56, 0.86]],
        [[33, -71, 0.76], [59, -73, 0.82], [85, -75, 0.78]],
        [[18, -55, 0.80], [59, -58, 0.88], [100, -61, 0.82]],
        [[21, -44, 0.78], [12, -31, 0.68]],
        [[44, -44, 0.74], [48, -33, 0.78]],
        [[69, -45, 0.74], [74, -34, 0.78]],
        [[92, -46, 0.78], [104, -33, 0.84]],
        [[29, -17, 0.78], [59, -19, 0.86], [89, -21, 0.80]],
        [[59, -29, 0.86], [59, -11, 0.90], [59, 4, 0.86]],
        [[10, 6, 0.84], [59, 4, 0.94], [110, 2, 0.88]]
      ]
    },
    '烯': {
      w: 120,
      strokes: [
        [[8, -92, 0.76], [12, -73, 0.84]],
        [[42, -96, 0.78], [32, -80, 0.70]],
        [[26, -122, 0.88], [26, -78, 0.92], [20, -32, 0.90], [5, 4, 0.70]],
        [[25, -48, 0.78], [39, -30, 0.84]],
        [[97, -124, 0.86], [79, -104, 0.88], [55, -85, 0.72]],
        [[61, -118, 0.82], [83, -104, 0.88], [108, -86, 0.86]],
        [[48, -68, 0.82], [82, -71, 0.90], [114, -74, 0.86]],
        [[80, -82, 0.86], [69, -52, 0.90], [54, -22, 0.84], [40, -1, 0.68]],
        [[58, -42, 0.84], [58, -20, 0.88], [59, 0, 0.82]],
        [[58, -43, 0.78], [84, -46, 0.86], [106, -47, 0.90], [108, -42, 0.86], [106, -18, 0.88], [104, -2, 0.86], [94, -8, 0.72]],
        [[82, -56, 0.88], [82, -22, 0.94], [82, 10, 0.88]]
      ]
    }
  }

  // =========================================================================
  // 2. EXACT TRACED DEEPSEEK WHALE LOGO GEOMETRY (normalized to [-1, 1])
  // =========================================================================
  var DS_OUTER_RAW = [
    [0.038,-0.709],[-0.062,-0.709],[-0.262,-0.646],[-0.508,-0.654],[-0.631,-0.626],
    [-0.762,-0.555],[-0.871,-0.446],[-0.945,-0.323],[-0.980,-0.223],[-1.000,-0.108],
    [-0.992,0.069],[-0.942,0.254],[-0.880,0.377],[-0.800,0.485],[-0.662,0.611],
    [-0.523,0.691],[-0.408,0.732],[-0.300,0.754],[-0.123,0.754],[0.092,0.698],
    [0.246,0.603],[0.385,0.631],[0.477,0.631],[0.574,0.598],[0.585,0.569],
    [0.569,0.542],[0.423,0.477],[0.406,0.454],[0.583,0.200],[0.655,-0.015],
    [0.682,-0.223],[0.831,-0.278],[0.915,-0.346],[0.980,-0.462],[1.000,-0.592],
    [0.969,-0.622],[0.877,-0.552],[0.738,-0.532],[0.634,-0.480],[0.577,-0.569],
    [0.462,-0.638],[0.412,-0.738],[0.392,-0.748],[0.345,-0.662],[0.338,-0.523],
    [0.389,-0.385],[0.498,-0.262],[0.478,-0.185],[0.462,-0.171],[0.423,-0.178],
    [0.346,-0.231],[0.138,-0.438],[0.012,-0.538],[-0.008,-0.592],[0.011,-0.638],
    [0.058,-0.686]
  ]

  var DS_HOLE_CRESCENT_RAW = [
    [-0.800,-0.205],[-0.723,-0.208],[-0.592,-0.180],[-0.477,-0.137],[-0.346,-0.055],
    [-0.200,0.085],[0.046,0.431],[0.198,0.575],[0.092,0.577],[0.008,0.552],
    [-0.231,0.382],[-0.315,0.342],[-0.338,0.345],[-0.358,0.369],[-0.317,0.492],
    [-0.338,0.525],[-0.454,0.520],[-0.562,0.455],[-0.718,0.292],[-0.826,0.069],
    [-0.862,-0.100],[-0.862,-0.169],[-0.846,-0.194]
  ]

  var DS_HOLE_EYE_RAW = [
    [0.069,-0.142],[0.146,-0.138],[0.235,-0.069],[0.315,0.054],[0.314,0.106],
    [0.246,0.123],[0.177,0.085],[0.157,0.054],[0.148,-0.054],[0.048,-0.109]
  ]

  var DS_EYE_DOT = { x: 0.073, y: -0.021, r: 0.025 }

  // =========================================================================
  // 3. MATH, SPLINE & ADAPTIVE LAYOUT HELPERS
  // =========================================================================
  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v
  }
  function clamp01(v) { return clamp(v, 0, 1) }
  function lerp(a, b, t) { return a + (b - a) * t }
  function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2 }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3) }
  function easeInCubic(t) { return t * t * t }
  function localDayKey(date) {
    var d = date || new Date()
    function two(n) { return n < 10 ? '0' + n : String(n) }
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate())
  }

  function sanitizeConfig(raw) {
    var src = raw && typeof raw === 'object' ? raw : {}
    var font = typeof src.font === 'string' && (src.font === 'cursive-vector' || src.font === 'custom' || FONT_PRESETS[src.font])
      ? src.font
      : DEFAULTS.font
    var text = typeof src.text === 'string'
      ? Array.from(src.text.replace(/[\r\n\t]+/g, ' ').trim()).slice(0, 48).join('')
      : DEFAULTS.text
    if (!text) text = DEFAULTS.text
    var customFont = typeof src.customFont === 'string' ? src.customFont.replace(/["\\<>]/g, '').trim().slice(0, 64) : ''
    var fs = Number(src.fontSize)
    if (!isFinite(fs)) fs = DEFAULTS.fontSize
    fs = Math.round(clamp(fs, 40, 160))
    var spd = Number(src.speed)
    if (!isFinite(spd)) spd = DEFAULTS.speed
    spd = clamp(spd, 0.5, 2.0)
    var mode = (src.mode === 'always' || src.mode === 'session' || src.mode === 'daily') ? src.mode : DEFAULTS.mode
    return {
      enabled: src.enabled === undefined ? DEFAULTS.enabled : !!src.enabled,
      mode: mode,
      text: text,
      font: font,
      customFont: customFont,
      fontSize: fs,
      speed: spd,
      allowSkip: src.allowSkip === undefined ? DEFAULTS.allowSkip : !!src.allowSkip
    }
  }

  function samplePalette(t) {
    var u = clamp01(t)
    for (var i = 0; i < STROKE_PALETTE.length - 1; i++) {
      var t0 = STROKE_PALETTE[i][0], c0 = STROKE_PALETTE[i][1]
      var t1 = STROKE_PALETTE[i + 1][0], c1 = STROKE_PALETTE[i + 1][1]
      if (u >= t0 && u <= t1) {
        var k = (u - t0) / Math.max(1e-6, t1 - t0)
        return [
          Math.round(lerp(c0[0], c1[0], k)),
          Math.round(lerp(c0[1], c1[1], k)),
          Math.round(lerp(c0[2], c1[2], k))
        ]
      }
    }
    return STROKE_PALETTE[STROKE_PALETTE.length - 1][1]
  }

  function evalCatmullRom(p0, p1, p2, p3, t, alpha) {
    var a = alpha === undefined ? 0.5 : alpha
    function dist(x, y) { return Math.max(1e-4, Math.hypot(y[0] - x[0], y[1] - x[1])) }
    var t0 = 0
    var t1 = t0 + Math.pow(dist(p0, p1), a)
    var t2 = t1 + Math.pow(dist(p1, p2), a)
    var t3 = t2 + Math.pow(dist(p2, p3), a)
    var u = lerp(t1, t2, t)
    function blend(pa, pb, ta, tb) {
      var w1 = (tb - u) / (tb - ta)
      var w2 = (u - ta) / (tb - ta)
      return [
        pa[0] * w1 + pb[0] * w2,
        pa[1] * w1 + pb[1] * w2,
        pa[2] * w1 + pb[2] * w2
      ]
    }
    var A1 = blend(p0, p1, t0, t1)
    var A2 = blend(p1, p2, t1, t2)
    var A3 = blend(p2, p3, t2, t3)
    var B1 = blend(A1, A2, t0, t2)
    var B2 = blend(A2, A3, t1, t3)
    return blend(B1, B2, t1, t2)
  }

  function sampleClosedSplineNormalized(pts, samplesPerSeg) {
    var n = pts.length
    var segs = samplesPerSeg || 5
    var out = []
    for (var i = 0; i < n; i++) {
      var p0 = [pts[(i - 1 + n) % n][0], pts[(i - 1 + n) % n][1], 1]
      var p1 = [pts[i][0], pts[i][1], 1]
      var p2 = [pts[(i + 1) % n][0], pts[(i + 1) % n][1], 1]
      var p3 = [pts[(i + 2) % n][0], pts[(i + 2) % n][1], 1]
      for (var s = 0; s < segs; s++) {
        var pt = evalCatmullRom(p0, p1, p2, p3, s / segs, 0.5)
        out.push([pt[0], pt[1]])
      }
    }
    return out
  }

  var DS_OUTER_UNIT = sampleClosedSplineNormalized(DS_OUTER_RAW, 5)
  var DS_CRESCENT_UNIT = sampleClosedSplineNormalized(DS_HOLE_CRESCENT_RAW, 4)
  var DS_EYE_UNIT = sampleClosedSplineNormalized(DS_HOLE_EYE_RAW, 4)

  function buildSmoothPolyline(controlPts, samplesPerSeg) {
    if (controlPts.length < 2) return null
    var segs = samplesPerSeg || 14
    var pts = controlPts.map(function (p) { return [p[0], p[1], p[2] == null ? 1.0 : p[2]] })
    var first = [pts[0][0] * 2 - pts[1][0], pts[0][1] * 2 - pts[1][1], pts[0][2]]
    var lastIdx = pts.length - 1
    var last = [pts[lastIdx][0] * 2 - pts[lastIdx - 1][0], pts[lastIdx][1] * 2 - pts[lastIdx - 1][1], pts[lastIdx][2]]

    var raw = []
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = i === 0 ? first : pts[i - 1]
      var p1 = pts[i]
      var p2 = pts[i + 1]
      var p3 = i + 2 < pts.length ? pts[i + 2] : last
      var steps = i === pts.length - 2 ? segs + 1 : segs
      for (var s = 0; s < steps; s++) {
        raw.push(evalCatmullRom(p0, p1, p2, p3, s / segs, 0.5))
      }
    }

    var cumLen = [0]
    for (var j = 1; j < raw.length; j++) {
      cumLen.push(cumLen[j - 1] + Math.hypot(raw[j][0] - raw[j - 1][0], raw[j][1] - raw[j - 1][1]))
    }
    var totalLen = cumLen[cumLen.length - 1]
    if (totalLen < 1) return null

    var stepPx = 2.4
    var count = Math.max(60, Math.min(1800, Math.ceil(totalLen / stepPx)))
    var uniform = []
    var cursor = 0
    for (var k = 0; k <= count; k++) {
      var targetD = (k / count) * totalLen
      while (cursor < cumLen.length - 2 && cumLen[cursor + 1] < targetD) cursor++
      var segLen = Math.max(1e-5, cumLen[cursor + 1] - cumLen[cursor])
      var frac = (targetD - cumLen[cursor]) / segLen
      var a = raw[cursor], b = raw[cursor + 1]
      uniform.push({
        x: lerp(a[0], b[0], frac),
        y: lerp(a[1], b[1], frac),
        w: lerp(a[2], b[2], frac),
        d: targetD,
        t: k / count
      })
    }

    for (var m = 0; m < uniform.length; m++) {
      var prev = uniform[Math.max(0, m - 2)]
      var next = uniform[Math.min(uniform.length - 1, m + 2)]
      var dx = next.x - prev.x
      var dy = next.y - prev.y
      var mag = Math.max(1e-4, Math.hypot(dx, dy))
      var downFactor = Math.max(0, dy / mag)
      uniform[m].w *= (0.88 + 0.24 * downFactor)
    }

    return { points: uniform, totalLen: totalLen }
  }

  function buildWordData(text) {
    var clean = (text || '').trim() || DEFAULTS.text
    var strokes = []
    var accents = []
    var fallbackChars = []
    var currentLatin = null
    var cursorX = 0
    var italicShear = 0.11
    var cjkShear = 0.03
    var wordGap = 52

    function flushLatin(addFlourish) {
      if (currentLatin && currentLatin.pts.length > 1) {
        if (addFlourish) {
          var end = currentLatin.pts[currentLatin.pts.length - 1]
          currentLatin.pts.push([end[0] + 20, end[1] - 10, 0.80])
        }
        strokes.push(currentLatin)
      }
      currentLatin = null
    }

    for (var i = 0; i < clean.length; i++) {
      var ch = clean[i]
      if (ch === ' ') {
        var nextChar = clean[i + 1]
        var nextIsLatin = nextChar && !!(GLYPHS[nextChar] || GLYPHS[nextChar.toLowerCase()])
        if (currentLatin && currentLatin.pts.length > 0 && nextIsLatin) {
          var prev = currentLatin.pts[currentLatin.pts.length - 1]
          var nextGlyph = GLYPHS[nextChar] || GLYPHS[nextChar.toLowerCase()]
          cursorX += wordGap
          var endX = cursorX + nextGlyph.entry[0] - nextGlyph.entry[1] * italicShear
          var endY = nextGlyph.entry[1]
          currentLatin.pts.push([lerp(prev[0], endX, 0.30), -2, 0.38])
          currentLatin.pts.push([lerp(prev[0], endX, 0.62), lerp(2, endY, 0.16), 0.34])
          if (endY < -50) {
            currentLatin.pts.push([lerp(prev[0], endX, 0.86), lerp(0, endY, 0.58), 0.38])
          }
        } else {
          flushLatin(false)
          cursorX += 46
        }
        continue
      }

      if (CJK_GLYPHS[ch]) {
        flushLatin(false)
        var cg = CJK_GLYPHS[ch]
        for (var sIdx = 0; sIdx < cg.strokes.length; sIdx++) {
          var rawStroke = cg.strokes[sIdx]
          var mappedPts = []
          for (var pIdx = 0; pIdx < rawStroke.length; pIdx++) {
            var rp = rawStroke[pIdx]
            mappedPts.push([cursorX + rp[0] - rp[1] * cjkShear, rp[1], rp[2] == null ? 0.9 : rp[2]])
          }
          strokes.push({ pts: mappedPts, isCJK: true })
        }
        cursorX += cg.w + 22
        continue
      }

      var g = GLYPHS[ch] || GLYPHS[ch.toLowerCase()]
      if (g) {
        if (!currentLatin) {
          currentLatin = { pts: [], isCJK: false, strokeIdx: strokes.length }
        }
        var curStrokeIdx = strokes.length
        for (var j = 0; j < g.pts.length; j++) {
          var gp = g.pts[j]
          var px = cursorX + gp[0] - gp[1] * italicShear
          var py = gp[1]
          if (currentLatin.pts.length > 0 && j === 0) {
            var prevPt = currentLatin.pts[currentLatin.pts.length - 1]
            if (Math.hypot(px - prevPt[0], py - prevPt[1]) < 8) continue
          }
          currentLatin.pts.push([px, py, gp[2] == null ? 1.0 : gp[2]])
        }
        if (ch === 'i') {
          accents.push({ type: 'dot', x: cursorX + 20 - (-82) * italicShear, y: -82, strokeIdx: curStrokeIdx, ctrlRatio: currentLatin.pts.length })
        } else if (ch === 'j') {
          accents.push({ type: 'dot', x: cursorX + 24 - (-82) * italicShear, y: -82, strokeIdx: curStrokeIdx, ctrlRatio: currentLatin.pts.length })
        } else if (ch === 't') {
          accents.push({
            type: 'bar',
            x: cursorX + 6 - (-78) * italicShear,
            y: -78,
            x2: cursorX + 38 - (-82) * italicShear,
            y2: -82,
            strokeIdx: curStrokeIdx,
            ctrlRatio: currentLatin.pts.length
          })
        }
        cursorX += g.w - 4
        continue
      }

      flushLatin(false)
      var isWide = /[\u2e80-\u9fff\uf900-\ufaff\u3000-\u30ff\uff00-\uffef]/.test(ch)
      var adv = isWide ? 114 : 62
      fallbackChars.push({ ch: ch, x: cursorX + adv * 0.5, y: -54, isWide: isWide })
      cursorX += adv + 4
    }

    flushLatin(true)
    return { strokes: strokes, accents: accents, fallbackChars: fallbackChars }
  }

  function measureRawWordBounds(wordData) {
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
    for (var i = 0; i < wordData.strokes.length; i++) {
      var pts = wordData.strokes[i].pts
      for (var j = 0; j < pts.length; j++) {
        var p = pts[j]
        if (p[0] < minX) minX = p[0]
        if (p[0] > maxX) maxX = p[0]
        if (p[1] < minY) minY = p[1]
        if (p[1] > maxY) maxY = p[1]
      }
    }
    for (var k = 0; k < wordData.fallbackChars.length; k++) {
      var fc = wordData.fallbackChars[k]
      minX = Math.min(minX, fc.x - 56)
      maxX = Math.max(maxX, fc.x + 56)
      minY = Math.min(minY, fc.y - 68)
      maxY = Math.max(maxY, fc.y + 68)
    }
    if (!isFinite(minX)) {
      minX = 0; maxX = 200; minY = -120; maxY = 14
    }
    return {
      minX: minX,
      maxX: maxX,
      minY: minY,
      maxY: maxY,
      rawW: Math.max(120, maxX - minX),
      rawH: Math.max(120, maxY - minY)
    }
  }

  /**
   * Pure deterministic adaptive geometry solver for ANY host container size
   * (W x H). Guarantees:
   *   - Isotropic 1:1 scaling (no horizontal/vertical distortion)
   *   - Text, whale logo, and ribbon arc strictly within host safe area
   *   - User fontSize (40..160) visibly respected while auto-clamped against clipping
   */
  function computeAdaptiveMetrics(width, height, rawCfg, rawWordBounds) {
    var cfg = sanitizeConfig(rawCfg)
    var W = Math.max(160, Number(width) || 960)
    var H = Math.max(120, Number(height) || 600)
    var shortSide = Math.min(W, H)

    var padX = clamp(W * 0.08, 16, 72)
    var padY = clamp(H * 0.10, 14, 64)
    var safeW = Math.max(112, W - padX * 2)
    var safeH = Math.max(84, H - padY * 2)

    var cx = W * 0.5
    var cy = H * 0.495

    // Reference host window 1280x760 -> vpScale = 1.0
    var vpScale = clamp(Math.min(W / 1280, H / 760), 0.30, 1.28)
    var targetFontPx = cfg.fontSize * vpScale

    // Isotropic whale radius: outer contour spans [-1..1] horizontally and [-0.748..0.754] vertically.
    // Dividing safeW by 2.55 and safeH by 2.15 leaves comfortable room for optical bloom without clipping.
    var whaleRadius = Math.max(22, Math.min(safeW / 2.55, safeH / 2.15, shortSide * 0.215))

    // Adaptive optical bloom blur scaled by container short side
    var outerBlur = clamp(shortSide * 0.013, 3.2, 11.5)
    var innerBlur = clamp(shortSide * 0.0048, 1.2, 4.2)

    // Compute cursive-vector uniform scale respecting user fontSize AND hard safe-area limits
    var wb = rawWordBounds || { minX: 0, maxX: 800, minY: -134, maxY: 16, rawW: 800, rawH: 150 }
    var desiredVectorScale = targetFontPx / 96
    var maxTextW = safeW * 0.94
    var maxTextH = safeH * 0.48
    var vectorScale = Math.min(desiredVectorScale, maxTextW / wb.rawW, maxTextH / wb.rawH)
    vectorScale = Math.max(0.08, vectorScale)

    var drawnW = wb.rawW * vectorScale
    var drawnH = wb.rawH * vectorScale
    var offsetX = cx - ((wb.minX + wb.maxX) * 0.5) * vectorScale
    var offsetY = cy - ((wb.minY + wb.maxY) * 0.5) * vectorScale

    var vectorBox = {
      minX: wb.minX * vectorScale + offsetX,
      maxX: wb.maxX * vectorScale + offsetX,
      minY: wb.minY * vectorScale + offsetY,
      maxY: wb.maxY * vectorScale + offsetY,
      width: drawnW,
      height: drawnH
    }

    var strokeBaseWidth = clamp(Math.min(vectorScale * 6.8, shortSide * 0.012), 1.8, 8.2)
    var typoTargetPx = clamp(Math.round(targetFontPx * 1.12), 16, Math.max(18, Math.floor(safeH * 0.44)))

    return {
      W: W,
      H: H,
      shortSide: shortSide,
      padX: padX,
      padY: padY,
      safeW: safeW,
      safeH: safeH,
      cx: cx,
      cy: cy,
      vpScale: vpScale,
      targetFontPx: targetFontPx,
      typoTargetPx: typoTargetPx,
      whaleRadius: whaleRadius,
      whaleBox: {
        minX: cx - whaleRadius,
        maxX: cx + whaleRadius,
        minY: cy - whaleRadius * 0.748,
        maxY: cy + whaleRadius * 0.754
      },
      vectorScale: vectorScale,
      vectorOffsetX: offsetX,
      vectorOffsetY: offsetY,
      vectorBox: vectorBox,
      strokeBaseWidth: strokeBaseWidth,
      outerBlur: outerBlur,
      innerBlur: innerBlur
    }
  }

  function resolveCanvasFont(cfg, fontSizePx) {
    if (cfg.font === 'custom') {
      var safe = cfg.customFont.replace(/["\\]/g, '')
      return '400 ' + fontSizePx + 'px ' + (safe ? '"' + safe + '", ' : '') + SANS_FALLBACK
    }
    var preset = FONT_PRESETS[cfg.font] || FONT_PRESETS.calligraphy
    return preset.style + ' ' + preset.weight + ' ' + fontSizePx + 'px ' + preset.family
  }

  // =========================================================================
  // 4. REUSABLE HOST-ADAPTIVE SPLASH INSTANCE
  //    Works both as host startup overlay (#dsh-whale-splash-root) and as an
  //    embedded preview inside Settings Panel or preview/index.html.
  // =========================================================================
  function createSplashInstance(container, initialConfig, options) {
    var opts = options || {}
    var embedded = !!opts.embedded
    var loop = !!opts.loop
    var onComplete = typeof opts.onComplete === 'function' ? opts.onComplete : null
    var cfg = sanitizeConfig(initialConfig)

    var stage = document.createElement('canvas')
    stage.className = 'dws-canvas'
    stage.setAttribute('aria-hidden', 'true')
    container.innerHTML = ''
    container.appendChild(stage)

    var skipBtn = null
    function syncSkipButton() {
      if (embedded || !cfg.allowSkip) {
        if (skipBtn && skipBtn.parentNode) skipBtn.parentNode.removeChild(skipBtn)
        skipBtn = null
        return
      }
      if (!skipBtn) {
        skipBtn = document.createElement('button')
        skipBtn.type = 'button'
        skipBtn.className = 'dws-skip-btn'
        skipBtn.textContent = '跳过 · Esc'
        skipBtn.addEventListener('click', function (e) {
          e.stopPropagation()
          finish()
        })
        container.appendChild(skipBtn)
      }
    }
    syncSkipButton()

    var ctx = stage.getContext('2d', { alpha: false })
    var crispCanvas = document.createElement('canvas')
    var crispCtx = crispCanvas.getContext('2d')
    var glowCanvas = document.createElement('canvas')
    var glowCtx = glowCanvas.getContext('2d')
    var typoCanvas = document.createElement('canvas')
    var typoCtx = typoCanvas.getContext('2d')

    var W = 0, H = 0, DPR = 1
    var metrics = null
    var wordStrokes = []
    var wordTotalTimeline = 1
    var wordBounds = { minX: 0, maxX: 1, scale: 1 }
    var wordAccents = []
    var wordFallbackChars = []
    var typoLayout = { minX: 0, maxX: 1, cy: 0, fontSize: 64, ready: false }
    var ribbonPath = null
    var starRadius = 100
    var strokeBaseWidth = 5.5

    function syncTypoBacking() {
      var typography = cfg.font !== 'cursive-vector'
      var tw = typography ? stage.width : 1
      var th = typography ? stage.height : 1
      if (typoCanvas.width !== tw) typoCanvas.width = tw
      if (typoCanvas.height !== th) typoCanvas.height = th
    }

    var destroyed = false
    var finished = false
    var manualSec = null
    var rafId = 0
    var startTime = performance.now()

    function mapClosedLoop(unitPts, cx, cy, r) {
      var res = new Array(unitPts.length + 1)
      for (var i = 0; i < unitPts.length; i++) {
        res[i] = { x: cx + unitPts[i][0] * r, y: cy + unitPts[i][1] * r }
      }
      res[unitPts.length] = res[0]
      return res
    }

    function appendLoopSubpath(targetCtx, unitPts, cx, cy, r) {
      if (!unitPts.length) return
      targetCtx.moveTo(cx + unitPts[0][0] * r, cy + unitPts[0][1] * r)
      for (var i = 1; i < unitPts.length; i++) {
        targetCtx.lineTo(cx + unitPts[i][0] * r, cy + unitPts[i][1] * r)
      }
      targetCtx.closePath()
    }

    function traceWhalePath(targetCtx, cx, cy, r, includeHoles) {
      targetCtx.beginPath()
      appendLoopSubpath(targetCtx, DS_OUTER_UNIT, cx, cy, r)
      if (includeHoles) {
        appendLoopSubpath(targetCtx, DS_CRESCENT_UNIT, cx, cy, r)
        appendLoopSubpath(targetCtx, DS_EYE_UNIT, cx, cy, r)
        var ex = cx + DS_EYE_DOT.x * r
        var ey = cy + DS_EYE_DOT.y * r
        var er = DS_EYE_DOT.r * r
        targetCtx.moveTo(ex + er, ey)
        targetCtx.arc(ex, ey, er, 0, Math.PI * 2)
      }
    }

    function buildTypographyBuffer(m) {
      var cx = m.cx
      var cy = m.cy
      var maxW = m.safeW * 0.94
      var fontSize = m.typoTargetPx

      typoCtx.save()
      typoCtx.setTransform(DPR, 0, 0, DPR, 0, 0)
      typoCtx.clearRect(0, 0, W, H)
      typoCtx.font = resolveCanvasFont(cfg, fontSize)

      function measureSafeWidth() {
        var tm = typoCtx.measureText(cfg.text)
        var boxW = (typeof tm.actualBoundingBoxLeft === 'number' && typeof tm.actualBoundingBoxRight === 'number')
          ? (tm.actualBoundingBoxLeft + tm.actualBoundingBoxRight)
          : tm.width
        return Math.max(32, Math.max(tm.width, boxW) * 1.06)
      }

      var measured = measureSafeWidth()
      if (measured > maxW) {
        fontSize = Math.max(14, Math.floor(fontSize * (maxW / measured)))
        typoCtx.font = resolveCanvasFont(cfg, fontSize)
        measured = measureSafeWidth()
      }

      var minX = clamp(cx - measured * 0.5, m.padX * 0.6, cx)
      var maxX = clamp(cx + measured * 0.5, cx, W - m.padX * 0.6)
      var grad = typoCtx.createLinearGradient(minX, cy, maxX, cy)
      for (var i = 0; i < STROKE_PALETTE.length; i++) {
        var rgb = STROKE_PALETTE[i][1]
        grad.addColorStop(STROKE_PALETTE[i][0], 'rgb(' + rgb[0] + ', ' + rgb[1] + ', ' + rgb[2] + ')')
      }

      typoCtx.textAlign = 'center'
      typoCtx.textBaseline = 'middle'
      typoCtx.lineJoin = 'round'
      typoCtx.lineCap = 'round'

      typoCtx.fillStyle = grad
      typoCtx.fillText(cfg.text, cx, cy)
      typoCtx.strokeStyle = 'rgba(255, 255, 255, 0.28)'
      typoCtx.lineWidth = Math.max(0.7, fontSize * 0.014)
      typoCtx.strokeText(cfg.text, cx, cy)
      typoCtx.restore()

      typoLayout = { minX: minX, maxX: maxX, cy: cy, fontSize: fontSize, ready: true }
    }

    function rebuildSceneGeometry() {
      if (W < 40 || H < 40) return
      var wordData = buildWordData(cfg.text)
      var rawBounds = measureRawWordBounds(wordData)
      metrics = computeAdaptiveMetrics(W, H, cfg, rawBounds)

      var cx = metrics.cx
      var cy = metrics.cy
      starRadius = metrics.whaleRadius

      if (cfg.font !== 'cursive-vector') {
        syncTypoBacking()
        buildTypographyBuffer(metrics)
        wordStrokes = []
        wordAccents = []
        wordFallbackChars = []
        wordBounds = {
          minX: typoLayout.minX,
          maxX: typoLayout.maxX,
          scale: typoLayout.fontSize / 110
        }
        strokeBaseWidth = clamp(Math.min(typoLayout.fontSize * 0.055, metrics.shortSide * 0.012), 2.0, 7.6)
      } else {
        syncTypoBacking()
        typoLayout.ready = false
        var scale = metrics.vectorScale
        var offsetX = metrics.vectorOffsetX
        var offsetY = metrics.vectorOffsetY
        wordBounds = {
          minX: metrics.vectorBox.minX,
          maxX: metrics.vectorBox.maxX,
          scale: scale
        }
        strokeBaseWidth = metrics.strokeBaseWidth

        wordStrokes = []
        var timelineCursor = 0
        var prevEndPt = null

        for (var idx = 0; idx < wordData.strokes.length; idx++) {
          var s = wordData.strokes[idx]
          var scaledCtrl = []
          for (var pi = 0; pi < s.pts.length; pi++) {
            scaledCtrl.push([s.pts[pi][0] * scale + offsetX, s.pts[pi][1] * scale + offsetY, s.pts[pi][2]])
          }
          var poly = buildSmoothPolyline(scaledCtrl, s.isCJK ? 10 : 14)
          if (!poly || !poly.points || poly.points.length < 2) continue

          if (prevEndPt) {
            var firstPt = poly.points[0]
            var hopDist = Math.hypot(firstPt.x - prevEndPt.x, firstPt.y - prevEndPt.y)
            var hopCost = Math.min(46 * scale, Math.max(14 * scale, hopDist * 0.24))
            timelineCursor += hopCost
          }

          var startD = timelineCursor
          var visualLen = s.isCJK ? Math.max(poly.totalLen, 26 * scale) : poly.totalLen
          timelineCursor += visualLen

          wordStrokes.push({
            points: poly.points,
            totalLen: poly.totalLen,
            startD: startD,
            endD: timelineCursor,
            isCJK: s.isCJK,
            rawIdx: idx,
            ctrlLen: s.pts.length
          })
          prevEndPt = poly.points[poly.points.length - 1]
        }

        wordTotalTimeline = Math.max(1, timelineCursor)

        wordAccents = wordData.accents.map(function (a) {
          var matchStroke = null
          for (var si = 0; si < wordStrokes.length; si++) {
            if (wordStrokes[si].rawIdx === a.strokeIdx) { matchStroke = wordStrokes[si]; break }
          }
          var ratio = matchStroke ? clamp01(a.ctrlRatio / Math.max(1, matchStroke.ctrlLen)) : 0.5
          var triggerD = matchStroke ? lerp(matchStroke.startD, matchStroke.endD, ratio) : 0
          var sx = a.x * scale + offsetX
          var sy = a.y * scale + offsetY
          return {
            type: a.type,
            x: sx,
            y: sy,
            x2: a.x2 !== undefined ? a.x2 * scale + offsetX : undefined,
            y2: a.y2 !== undefined ? a.y2 * scale + offsetY : undefined,
            uTime: clamp01(triggerD / wordTotalTimeline),
            uColor: clamp01((sx - wordBounds.minX) / Math.max(1, wordBounds.maxX - wordBounds.minX))
          }
        })

        wordFallbackChars = wordData.fallbackChars.map(function (fc) {
          var fx = fc.x * scale + offsetX
          return {
            ch: fc.ch,
            x: fx,
            y: fc.y * scale + offsetY,
            isWide: fc.isWide,
            uColor: clamp01((fx - wordBounds.minX) / Math.max(1, wordBounds.maxX - wordBounds.minX))
          }
        })
      }

      // Adaptive counter-clockwise ribbon strictly clamped inside host container safe area
      var lastStroke = wordStrokes.length > 0 ? wordStrokes[wordStrokes.length - 1] : null
      var endPt = cfg.font !== 'cursive-vector'
        ? { x: typoLayout.maxX + Math.min(8, metrics.padX * 0.2), y: cy + typoLayout.fontSize * 0.12 }
        : (lastStroke ? lastStroke.points[lastStroke.points.length - 1] : { x: wordBounds.maxX, y: cy })

      var logoEntryX = cx + DS_OUTER_RAW[0][0] * starRadius
      var logoEntryY = cy + DS_OUTER_RAW[0][1] * starRadius

      var minSafeX = metrics.padX * 0.55
      var maxSafeX = W - metrics.padX * 0.55
      var minSafeY = metrics.padY * 0.48
      var maxSafeY = H - metrics.padY * 0.48

      var rightSwing = Math.min(maxSafeX, Math.max(endPt.x + metrics.safeW * 0.08, wordBounds.maxX + metrics.safeW * 0.06))
      var topApexY = clamp(cy - starRadius * 1.48, minSafeY, cy - starRadius * 0.92)
      var liftStep = Math.min(metrics.safeH * 0.16, Math.max(18, (endPt.y - topApexY) * 0.36))

      var ribbonCtrl = [
        [clamp(endPt.x, minSafeX, maxSafeX), clamp(endPt.y, minSafeY, maxSafeY), 0.84],
        [clamp(lerp(endPt.x, rightSwing, 0.55), minSafeX, maxSafeX), clamp(endPt.y - liftStep * 0.14, minSafeY, maxSafeY), 0.92],
        [rightSwing, clamp(endPt.y - liftStep, minSafeY, maxSafeY), 0.96],
        [clamp(rightSwing - metrics.safeW * 0.025, minSafeX, maxSafeX), clamp(topApexY + liftStep * 0.45, minSafeY, maxSafeY), 0.95],
        [clamp(cx + Math.min(metrics.safeW * 0.20, starRadius * 1.15), minSafeX, maxSafeX), topApexY, 0.92],
        [clamp(cx + Math.min(metrics.safeW * 0.06, starRadius * 0.32), minSafeX, maxSafeX), clamp(topApexY + liftStep * 0.25, minSafeY, maxSafeY), 0.90],
        [logoEntryX, logoEntryY, 0.92]
      ]
      ribbonPath = buildSmoothPolyline(ribbonCtrl, 18)
    }

    function measureContainerSize() {
      var rect = container.getBoundingClientRect ? container.getBoundingClientRect() : null
      var cw = rect && rect.width > 0 ? rect.width : (container.clientWidth || document.documentElement.clientWidth || window.innerWidth || 960)
      var ch = rect && rect.height > 0 ? rect.height : (container.clientHeight || document.documentElement.clientHeight || window.innerHeight || 600)
      return { w: Math.max(160, Math.round(cw)), h: Math.max(120, Math.round(ch)) }
    }

    function resize() {
      if (destroyed) return
      var sz = measureContainerSize()
      var rawDpr = Math.min(window.devicePixelRatio || 1, MAX_RENDER_DPR)
      // Keep the per-frame backing store bounded. The splash is decorative:
      // sharpness can yield to a stable frame rate on 2x/4K or software-rendered hosts.
      var budgetDpr = Math.sqrt(MAX_STAGE_PIXELS / Math.max(1, sz.w * sz.h))
      var nextDpr = Math.max(MIN_RENDER_DPR, Math.min(rawDpr, budgetDpr))
      nextDpr = Math.round(nextDpr * 100) / 100
      if (sz.w === W && sz.h === H && nextDpr === DPR && metrics) return

      W = sz.w
      H = sz.h
      DPR = nextDpr

      stage.width = Math.round(W * DPR)
      stage.height = Math.round(H * DPR)
      stage.style.width = W + 'px'
      stage.style.height = H + 'px'

      crispCanvas.width = stage.width
      crispCanvas.height = stage.height
      syncTypoBacking()
      glowCanvas.width = Math.max(1, Math.round(W * 0.5))
      glowCanvas.height = Math.max(1, Math.round(H * 0.5))

      rebuildSceneGeometry()
      if (manualSec !== null) {
        renderFrameAt(manualSec)
      }
    }

    function renderPolylineSlice(targetCtx, points, startIdx, endIdx, baseWidth, colorMode, fadeTail) {
      var sIdx = Math.max(0, startIdx)
      var eIdx = Math.min(points.length - 1, endIdx)
      if (eIdx <= sIdx) return

      targetCtx.lineCap = 'round'
      targetCtx.lineJoin = 'round'

      var span = Math.max(1, eIdx - sIdx)
      var xSpan = Math.max(1, wordBounds.maxX - wordBounds.minX)

      for (var i = sIdx; i < eIdx; i++) {
        var a = points[i]
        var b = points[i + 1]
        var rgb
        if (colorMode === 'ribbon') {
          var local = (i - sIdx) / span
          rgb = samplePalette(lerp(0.88, 0.36, local))
        } else {
          var mx = (a.x + b.x) * 0.5
          rgb = samplePalette(clamp01((mx - wordBounds.minX) / xSpan))
        }

        var alpha = 1.0
        var widthScale = 1.0
        if (fadeTail) {
          var fl = (i - sIdx) / span
          alpha = Math.pow(fl, 1.85)
          widthScale = 0.25 + 0.85 * Math.pow(fl, 0.7)
        }

        var lw = Math.max(1.0, baseWidth * ((a.w + b.w) * 0.5) * widthScale)
        targetCtx.strokeStyle = 'rgba(' + rgb[0] + ', ' + rgb[1] + ', ' + rgb[2] + ', ' + alpha.toFixed(3) + ')'
        targetCtx.lineWidth = lw
        targetCtx.beginPath()
        targetCtx.moveTo(a.x, a.y)
        targetCtx.lineTo(b.x, b.y)
        targetCtx.stroke()
      }

      if (!fadeTail) {
        targetCtx.strokeStyle = 'rgba(255, 255, 255, 0.30)'
        targetCtx.lineWidth = Math.max(0.7, baseWidth * 0.28)
        targetCtx.beginPath()
        targetCtx.moveTo(points[sIdx].x, points[sIdx].y)
        for (var j = sIdx + 1; j <= eIdx; j++) {
          targetCtx.lineTo(points[j].x, points[j].y)
        }
        targetCtx.stroke()
      }
    }

    function renderWordAccents(targetCtx, drawProg) {
      if (!wordAccents.length) return
      targetCtx.lineCap = 'round'
      for (var i = 0; i < wordAccents.length; i++) {
        var a = wordAccents[i]
        var appear = clamp01((drawProg - a.uTime + 0.01) / 0.06)
        if (appear <= 0.01) continue
        var eased = easeOutCubic(appear)
        var rgb = samplePalette(a.uColor)

        targetCtx.save()
        targetCtx.globalAlpha = eased
        if (a.type === 'dot') {
          var r = Math.max(1.5, strokeBaseWidth * 0.44 * eased)
          targetCtx.fillStyle = 'rgb(' + rgb[0] + ', ' + rgb[1] + ', ' + rgb[2] + ')'
          targetCtx.beginPath()
          targetCtx.arc(a.x, a.y, r, 0, Math.PI * 2)
          targetCtx.fill()

          targetCtx.fillStyle = 'rgba(255, 255, 255, 0.55)'
          targetCtx.beginPath()
          targetCtx.arc(a.x, a.y, r * 0.45, 0, Math.PI * 2)
          targetCtx.fill()
        } else if (a.type === 'bar') {
          var ex = lerp(a.x, a.x2, eased)
          var ey = lerp(a.y, a.y2, eased)
          targetCtx.strokeStyle = 'rgb(' + rgb[0] + ', ' + rgb[1] + ', ' + rgb[2] + ')'
          targetCtx.lineWidth = Math.max(1.4, strokeBaseWidth * 0.62)
          targetCtx.beginPath()
          targetCtx.moveTo(a.x, a.y)
          targetCtx.lineTo(ex, ey)
          targetCtx.stroke()

          targetCtx.strokeStyle = 'rgba(255, 255, 255, 0.35)'
          targetCtx.lineWidth = Math.max(0.7, strokeBaseWidth * 0.22)
          targetCtx.beginPath()
          targetCtx.moveTo(a.x, a.y)
          targetCtx.lineTo(ex, ey)
          targetCtx.stroke()
        }
        targetCtx.restore()
      }
    }

    function drawSparkTip(targetCtx, x, y, intensity, baseRadius) {
      if (intensity <= 0.01) return
      var radius = (baseRadius || 24) * clamp(metrics.shortSide / 720, 0.45, 1.15)
      targetCtx.save()
      targetCtx.globalCompositeOperation = 'lighter'

      var outer = targetCtx.createRadialGradient(x, y, 0, x, y, radius * 1.45)
      outer.addColorStop(0.0, 'rgba(255, 255, 255, ' + (0.95 * intensity).toFixed(3) + ')')
      outer.addColorStop(0.18, 'rgba(225, 240, 255, ' + (0.68 * intensity).toFixed(3) + ')')
      outer.addColorStop(0.45, 'rgba(175, 210, 255, ' + (0.24 * intensity).toFixed(3) + ')')
      outer.addColorStop(1.0, 'rgba(140, 180, 255, 0)')

      targetCtx.fillStyle = outer
      targetCtx.beginPath()
      targetCtx.arc(x, y, radius * 1.45, 0, Math.PI * 2)
      targetCtx.fill()

      targetCtx.fillStyle = 'rgba(255, 255, 255, ' + intensity.toFixed(3) + ')'
      targetCtx.beginPath()
      targetCtx.arc(x, y, Math.max(1.6, strokeBaseWidth * 0.45), 0, Math.PI * 2)
      targetCtx.fill()
      targetCtx.restore()
    }

    function compositeWithBloom(alpha, glowBoost) {
      if (alpha <= 0.004 || !metrics) return
      var boost = glowBoost === undefined ? 1.0 : glowBoost
      var gw = glowCanvas.width
      var gh = glowCanvas.height

      glowCtx.save()
      glowCtx.clearRect(0, 0, gw, gh)
      glowCtx.filter = 'blur(' + metrics.outerBlur.toFixed(1) + 'px)'
      glowCtx.drawImage(crispCanvas, 0, 0, gw, gh)
      glowCtx.restore()

      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)

      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = Math.min(1, alpha * 0.72 * boost)
      ctx.drawImage(glowCanvas, 0, 0, stage.width, stage.height)

      glowCtx.save()
      glowCtx.clearRect(0, 0, gw, gh)
      glowCtx.filter = 'blur(' + metrics.innerBlur.toFixed(1) + 'px)'
      glowCtx.drawImage(crispCanvas, 0, 0, gw, gh)
      glowCtx.restore()

      ctx.globalAlpha = Math.min(1, alpha * 0.55 * boost)
      ctx.drawImage(glowCanvas, 0, 0, stage.width, stage.height)

      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = alpha
      ctx.drawImage(crispCanvas, 0, 0)
      ctx.restore()
    }

    function drawSolidDeepSeekWhale(cx, cy, r, fillAlpha, auraAlpha) {
      if (fillAlpha <= 0.005) return

      if (auraAlpha > 0.01) {
        ctx.save()
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0)
        ctx.globalCompositeOperation = 'lighter'
        var aura = ctx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r * 1.65)
        aura.addColorStop(0.0, 'rgba(77, 107, 254, ' + (0.36 * auraAlpha).toFixed(3) + ')')
        aura.addColorStop(0.45, 'rgba(92, 165, 255, ' + (0.14 * auraAlpha).toFixed(3) + ')')
        aura.addColorStop(1.0, 'rgba(60, 90, 240, 0)')
        ctx.fillStyle = aura
        ctx.beginPath()
        ctx.arc(cx, cy, r * 1.65, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }

      crispCtx.save()
      crispCtx.setTransform(DPR, 0, 0, DPR, 0, 0)
      crispCtx.clearRect(0, 0, W, H)

      traceWhalePath(crispCtx, cx, cy, r, true)

      var grad = crispCtx.createLinearGradient(cx - r, cy - r * 0.75, cx + r, cy + r * 0.75)
      grad.addColorStop(0.00, '#5D7CFF')
      grad.addColorStop(0.45, '#4D6BFE')
      grad.addColorStop(0.82, '#5386FF')
      grad.addColorStop(1.00, '#62B6FF')
      crispCtx.fillStyle = grad
      crispCtx.fill('evenodd')

      crispCtx.strokeStyle = 'rgba(164, 198, 255, 0.42)'
      crispCtx.lineWidth = Math.max(1.0, r * 0.012)
      crispCtx.lineJoin = 'round'
      crispCtx.stroke()
      crispCtx.restore()

      compositeWithBloom(fillAlpha, 0.95)
    }

    function renderFrameAt(sec) {
      if (!metrics || W < 40 || H < 40) return

      ctx.save()
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0)
      ctx.fillStyle = '#070709'
      ctx.fillRect(0, 0, W, H)
      ctx.restore()

      var cx = metrics.cx
      var cy = metrics.cy

      // PHASE 1: Multi-stroke Cursive / Custom Font Welcome Text
      if ((typoLayout.ready || wordStrokes.length > 0 || wordFallbackChars.length > 0) && sec >= TIMING.blackIntro && sec < TIMING.logoDrawEnd) {
        var writeDur = TIMING.writeEnd - TIMING.blackIntro
        var rawProg = clamp01((sec - TIMING.blackIntro) / writeDur)
        var easedProg = 0.14 * rawProg + 0.86 * easeInOutCubic(rawProg)
        var currentD = easedProg * wordTotalTimeline

        var wordAlpha = 1.0
        if (sec > TIMING.writeEnd) {
          wordAlpha = 1.0 - easeOutCubic(clamp01((sec - TIMING.writeEnd) / 1.18))
        }

        if (wordAlpha > 0.005) {
          crispCtx.save()
          crispCtx.setTransform(DPR, 0, 0, DPR, 0, 0)
          crispCtx.clearRect(0, 0, W, H)

          var activeTip = null
          var activeTipIntensity = 1.0

          if (typoLayout.ready) {
            var spanX = Math.max(1, typoLayout.maxX - typoLayout.minX)
            var feather = Math.max(18, spanX * 0.09)
            var edgeX = lerp(typoLayout.minX - feather * 0.6, typoLayout.maxX + feather, easedProg)

            crispCtx.save()
            crispCtx.setTransform(1, 0, 0, 1, 0, 0)
            crispCtx.drawImage(typoCanvas, 0, 0)
            crispCtx.setTransform(DPR, 0, 0, DPR, 0, 0)

            if (easedProg < 0.998) {
              crispCtx.globalCompositeOperation = 'destination-in'
              var mask = crispCtx.createLinearGradient(edgeX - feather, cy - 24, edgeX + feather * 0.35, cy + 24)
              mask.addColorStop(0, 'rgba(255,255,255,1)')
              mask.addColorStop(1, 'rgba(255,255,255,0)')
              crispCtx.fillStyle = mask
              crispCtx.fillRect(0, 0, W, H)
            }
            crispCtx.restore()

            if (sec <= TIMING.writeEnd) {
              var tipX = clamp01(easedProg) * spanX + typoLayout.minX
              var waveY = Math.sin(easedProg * Math.PI * 10) * (typoLayout.fontSize * 0.15)
              activeTip = { x: tipX, y: cy + waveY }
              activeTipIntensity = 0.95
            }
          } else {
            for (var i = 0; i < wordStrokes.length; i++) {
              var s = wordStrokes[i]
              var sw = s.isCJK ? strokeBaseWidth * 0.90 : strokeBaseWidth
              if (currentD >= s.endD) {
                renderPolylineSlice(crispCtx, s.points, 0, s.points.length - 1, sw, 'word', false)
                if (i + 1 < wordStrokes.length && currentD < wordStrokes[i + 1].startD) {
                  var nextS = wordStrokes[i + 1]
                  var hopT = clamp01((currentD - s.endD) / Math.max(1e-4, nextS.startD - s.endD))
                  var pFrom = s.points[s.points.length - 1]
                  var pTo = nextS.points[0]
                  var midX = (pFrom.x + pTo.x) * 0.5
                  var midY = (pFrom.y + pTo.y) * 0.5 - 8 * metrics.vpScale
                  var mt = 1 - hopT
                  activeTip = {
                    x: mt * mt * pFrom.x + 2 * mt * hopT * midX + hopT * hopT * pTo.x,
                    y: mt * mt * pFrom.y + 2 * mt * hopT * midY + hopT * hopT * pTo.y
                  }
                  activeTipIntensity = 0.68
                }
              } else if (currentD > s.startD) {
                var localT = clamp01((currentD - s.startD) / Math.max(1e-4, s.endD - s.startD))
                var endIdx = Math.max(1, Math.floor(localT * (s.points.length - 1)))
                renderPolylineSlice(crispCtx, s.points, 0, endIdx, sw, 'word', false)
                activeTip = s.points[endIdx]
                activeTipIntensity = 1.0
                break
              } else {
                break
              }
            }

            if (!activeTip && wordStrokes.length > 0 && sec <= TIMING.writeEnd) {
              var lastS = wordStrokes[wordStrokes.length - 1]
              activeTip = lastS.points[lastS.points.length - 1]
            }

            renderWordAccents(crispCtx, easedProg)

            if (wordFallbackChars.length > 0) {
              var fbSize = Math.max(14, Math.round(114 * wordBounds.scale))
              crispCtx.font = '300 ' + fbSize + 'px "STKaiti", "KaiTi", "Songti SC", "PingFang SC", "Segoe UI Light", sans-serif'
              crispCtx.textAlign = 'center'
              crispCtx.textBaseline = 'middle'
              for (var fi = 0; fi < wordFallbackChars.length; fi++) {
                var fc = wordFallbackChars[fi]
                var show = clamp01((easedProg - fc.uColor * 0.86) / 0.14)
                if (show <= 0.01) continue
                var rgb = samplePalette(fc.uColor)
                crispCtx.save()
                crispCtx.globalAlpha = easeOutCubic(show)
                crispCtx.fillStyle = 'rgb(' + rgb[0] + ', ' + rgb[1] + ', ' + rgb[2] + ')'
                crispCtx.fillText(fc.ch, fc.x, fc.y)
                crispCtx.strokeStyle = 'rgba(255, 255, 255, 0.28)'
                crispCtx.lineWidth = Math.max(0.7, fbSize * 0.015)
                crispCtx.strokeText(fc.ch, fc.x, fc.y)
                crispCtx.restore()
                if (show < 0.98 && sec <= TIMING.writeEnd) {
                  activeTip = { x: fc.x, y: fc.y }
                  activeTipIntensity = 0.9
                }
              }
            }
          }

          crispCtx.restore()
          compositeWithBloom(wordAlpha, 1.05)

          if (sec <= TIMING.writeEnd && activeTip) {
            ctx.save()
            ctx.setTransform(DPR, 0, 0, DPR, 0, 0)
            var tipFadeIn = clamp01((sec - TIMING.blackIntro) / 0.18)
            drawSparkTip(ctx, activeTip.x, activeTip.y, tipFadeIn * activeTipIntensity, 24)
            ctx.restore()
          }
        }
      }

      // PHASE 2: Sweeping Counter-Clockwise Ribbon Arc
      if (ribbonPath && sec >= TIMING.writeEnd && sec <= TIMING.ribbonEnd + 0.28) {
        var rp = ribbonPath.points
        var rt = clamp01((sec - TIMING.writeEnd) / (TIMING.ribbonEnd - TIMING.writeEnd))
        var headIdx = Math.floor(easeInOutCubic(rt) * (rp.length - 1))
        var tailSpan = Math.floor(rp.length * 0.42)
        var tailIdx = Math.max(0, headIdx - tailSpan)
        var drainT = clamp01((sec - TIMING.ribbonEnd) / 0.25)
        var actualTail = Math.floor(lerp(tailIdx, headIdx, easeInCubic(drainT)))

        if (headIdx > actualTail + 1) {
          crispCtx.save()
          crispCtx.setTransform(DPR, 0, 0, DPR, 0, 0)
          crispCtx.clearRect(0, 0, W, H)
          renderPolylineSlice(crispCtx, rp, actualTail, headIdx, strokeBaseWidth * 1.05, 'ribbon', true)
          crispCtx.restore()

          compositeWithBloom(1.0 - drainT * 0.85, 1.25)

          if (sec <= TIMING.ribbonEnd) {
            var head = rp[headIdx]
            ctx.save()
            ctx.setTransform(DPR, 0, 0, DPR, 0, 0)
            drawSparkTip(ctx, head.x, head.y, 1.15, 28)
            ctx.restore()
          }
        }
      }

      // PHASE 3: DeepSeek Whale Outline Formation
      if (sec >= TIMING.ribbonEnd && sec < TIMING.logoFillEnd + 0.15) {
        var outlineProg = clamp01((sec - TIMING.ribbonEnd) / (TIMING.logoDrawEnd - TIMING.ribbonEnd))
        var easedOutline = easeInOutCubic(outlineProg)
        var whalePts = mapClosedLoop(DS_OUTER_UNIT, cx, cy, starRadius)
        var drawEnd = Math.floor(easedOutline * (whalePts.length - 1))

        var outlineAlpha = 1.0
        if (sec > TIMING.logoDrawEnd) {
          outlineAlpha = 1.0 - easeOutCubic(clamp01((sec - TIMING.logoDrawEnd) / 0.26))
        }

        if (drawEnd > 1 && outlineAlpha > 0.01) {
          crispCtx.save()
          crispCtx.setTransform(DPR, 0, 0, DPR, 0, 0)
          crispCtx.clearRect(0, 0, W, H)
          crispCtx.lineCap = 'round'
          crispCtx.lineJoin = 'round'

          var whaleGrad = crispCtx.createLinearGradient(cx - starRadius, cy - starRadius, cx + starRadius, cy + starRadius)
          whaleGrad.addColorStop(0.0, '#7AA2FF')
          whaleGrad.addColorStop(0.45, '#4D6BFE')
          whaleGrad.addColorStop(0.8, '#62B8FF')
          whaleGrad.addColorStop(1.0, '#96E8FA')

          crispCtx.strokeStyle = whaleGrad
          crispCtx.lineWidth = Math.max(1.8, strokeBaseWidth * 0.86)
          crispCtx.beginPath()
          crispCtx.moveTo(whalePts[0].x, whalePts[0].y)
          for (var wi = 1; wi <= drawEnd; wi++) {
            crispCtx.lineTo(whalePts[wi].x, whalePts[wi].y)
          }
          crispCtx.stroke()

          crispCtx.strokeStyle = 'rgba(255, 255, 255, 0.36)'
          crispCtx.lineWidth = Math.max(0.7, strokeBaseWidth * 0.26)
          crispCtx.stroke()

          var innerT = clamp01((outlineProg - 0.62) / 0.36)
          if (innerT > 0.01) {
            crispCtx.save()
            crispCtx.globalAlpha = easeOutCubic(innerT) * 0.9
            crispCtx.strokeStyle = '#8FB4FF'
            crispCtx.lineWidth = Math.max(1.2, strokeBaseWidth * 0.56)
            crispCtx.beginPath()
            appendLoopSubpath(crispCtx, DS_CRESCENT_UNIT, cx, cy, starRadius)
            appendLoopSubpath(crispCtx, DS_EYE_UNIT, cx, cy, starRadius)
            crispCtx.stroke()
            crispCtx.restore()
          }

          crispCtx.restore()
          compositeWithBloom(outlineAlpha, 1.15)

          if (outlineProg < 0.995) {
            var tip = whalePts[drawEnd]
            ctx.save()
            ctx.setTransform(DPR, 0, 0, DPR, 0, 0)
            drawSparkTip(ctx, tip.x, tip.y, 1.05, 24)
            ctx.restore()
          }
        }
      }

      // PHASE 4: Solid DeepSeek Whale Logo Fill
      if (sec >= TIMING.logoDrawEnd - 0.14 && sec < TIMING.logoFillEnd + 0.36) {
        var inT = clamp01((sec - (TIMING.logoDrawEnd - 0.14)) / 0.42)
        var outT = clamp01((sec - TIMING.logoFillEnd) / 0.34)
        var fillAlpha = easeOutCubic(inT) * (1.0 - easeInCubic(outT))
        var scalePulse = lerp(0.94, 1.04, easeOutCubic(inT)) * lerp(1.0, 0.72, easeInCubic(outT))
        drawSolidDeepSeekWhale(cx, cy, starRadius * scalePulse, fillAlpha, fillAlpha)
      }

      // PHASE 5: Concentric DeepSeek Whale Ripples / Zoom Portal
      if (sec >= TIMING.logoFillEnd - 0.05 && sec <= TIMING.rippleEnd) {
        var rTime = sec - (TIMING.logoFillEnd - 0.05)
        var totalRippleDur = TIMING.rippleEnd - (TIMING.logoFillEnd - 0.05)
        var maxScale = (Math.hypot(W, H) * 0.84) / Math.max(1, starRadius)

        crispCtx.save()
        crispCtx.setTransform(DPR, 0, 0, DPR, 0, 0)
        crispCtx.clearRect(0, 0, W, H)

        var numRings = RIPPLE_COLORS.length
        for (var ri = 0; ri < numRings; ri++) {
          var delay = ri * 0.105
          var ringDur = totalRippleDur - (numRings - 1) * 0.082
          var localT = (rTime - delay) / Math.max(0.2, ringDur)
          if (localT <= 0 || localT >= 1.04) continue

          var u = clamp01(localT)
          var rScale = 0.42 * Math.pow(maxScale / 0.42, Math.pow(u, 1.78))
          var fadeIn = clamp01(u / 0.14)
          var fadeOut = 1.0 - clamp01((u - 0.82) / 0.18)
          var ringAlpha = fadeIn * fadeOut * (0.95 - ri * 0.04)
          if (ringAlpha <= 0.01) continue

          var lw = Math.max(1.5, (2.2 + rScale * 1.45) * (strokeBaseWidth / 6.2))
          crispCtx.save()
          crispCtx.globalAlpha = ringAlpha
          crispCtx.strokeStyle = RIPPLE_COLORS[ri]
          crispCtx.lineWidth = lw
          crispCtx.lineJoin = 'round'
          crispCtx.lineCap = 'round'
          traceWhalePath(crispCtx, cx, cy, starRadius * rScale, false)
          crispCtx.stroke()

          crispCtx.strokeStyle = 'rgba(255, 255, 255, 0.40)'
          crispCtx.lineWidth = lw * 0.30
          crispCtx.stroke()
          crispCtx.restore()
        }

        crispCtx.restore()
        compositeWithBloom(1.0, 1.15)
      }
    }

    function finish() {
      if (finished || destroyed) return
      finished = true
      if (onComplete) onComplete()
    }

    var firstFrameReported = false
    function reportFirstFrame() {
      if (firstFrameReported || destroyed) return
      firstFrameReported = true
      if (typeof opts.onFirstFrame === 'function') {
        try { opts.onFirstFrame() } catch (err) { /* playback bookkeeping must not break rendering */ }
      }
    }

    function tick(now) {
      if (destroyed) return
      try {
        if (manualSec === null) {
          var elapsed = ((now - startTime) / 1000) * cfg.speed
          if (elapsed < TIMING.blackoutEnd) {
            renderFrameAt(elapsed)
          } else if (loop) {
            startTime = now
            renderFrameAt(0)
          } else {
            renderFrameAt(TIMING.blackoutEnd)
            reportFirstFrame()
            finish()
            return
          }
          reportFirstFrame()
        }
        rafId = window.requestAnimationFrame(tick)
      } catch (err) {
        failSession(err)
      }
    }

    // Observe container size dynamically (never forces fullscreen)
    var ro = null
    if (typeof window.ResizeObserver === 'function') {
      ro = new window.ResizeObserver(function () {
        try { resize() } catch (err) { failSession(err) }
      })
      try { ro.observe(container) } catch (e) {}
    }
    var onWindowResize = function () {
      try { resize() } catch (err) { failSession(err) }
    }
    window.addEventListener('resize', onWindowResize)

    var onKeyDown = null
    var onStageClick = null
    if (!embedded) {
      onKeyDown = function (e) {
        if (!cfg.allowSkip) return
        if (e.key === 'Escape' || e.code === 'Space' || e.key === 'Enter') {
          e.preventDefault()
          finish()
        }
      }
      onStageClick = function () {
        if (cfg.allowSkip) finish()
      }
      window.addEventListener('keydown', onKeyDown)
      stage.addEventListener('click', onStageClick)
    }

    resize()
    if (typeof opts.initialSec === 'number') {
      manualSec = opts.initialSec
      renderFrameAt(manualSec)
      reportFirstFrame()
    } else {
      startTime = performance.now()
      rafId = window.requestAnimationFrame(tick)
    }

    function destroyInstance() {
      if (destroyed) return
      destroyed = true
      if (rafId) window.cancelAnimationFrame(rafId)
      if (ro) try { ro.disconnect() } catch (e) {}
      window.removeEventListener('resize', onWindowResize)
      if (onKeyDown) window.removeEventListener('keydown', onKeyDown)
      if (onStageClick) stage.removeEventListener('click', onStageClick)
    }

    function failSession(err) {
      if (destroyed) return
      try {
        if (typeof console !== 'undefined' && console.warn) console.warn('[dsh-whale-splash] animation aborted:', err)
      } catch (_) {}
      destroyInstance()
      if (onComplete) {
        try { onComplete(err) } catch (_) {}
      }
    }

    return {
      update: function (nextCfg) {
        if (destroyed) return
        try {
          cfg = sanitizeConfig(nextCfg)
          syncSkipButton()
          rebuildSceneGeometry()
          if (manualSec !== null) renderFrameAt(manualSec)
        } catch (err) { failSession(err) }
      },
      replay: function (nextCfg) {
        if (destroyed) return
        try {
          if (nextCfg) {
            cfg = sanitizeConfig(nextCfg)
            syncSkipButton()
            rebuildSceneGeometry()
          }
          finished = false
          manualSec = null
          startTime = performance.now()
          if (rafId) window.cancelAnimationFrame(rafId)
          rafId = window.requestAnimationFrame(tick)
        } catch (err) { failSession(err) }
      },
      scrub: function (sec) {
        if (destroyed) return
        try {
          manualSec = clamp(Number(sec) || 0, 0, TIMING.blackoutEnd)
          renderFrameAt(manualSec)
        } catch (err) { failSession(err) }
      },
      getMetrics: function () {
        return metrics
      },
      destroy: destroyInstance
    }
  }

  // =========================================================================
  // 5. HOST OVERLAY LIFECYCLE CONTROLLER
  // =========================================================================
  var activeOverlay = null

  function unlockHost() {
    try {
      if (document.documentElement && document.documentElement.classList) {
        document.documentElement.classList.remove('dws-lock')
      }
      if (document.body && document.body.style) {
        document.body.style.overflow = ''
      }
    } catch (e) {}
  }

  function dismissOverlay(immediate) {
    var current = activeOverlay
    activeOverlay = null
    if (current && current.instance) {
      current.instance.destroy()
    }
    var root = (current && current.root) || document.getElementById(ROOT_ID)
    unlockHost()
    if (!root) return
    if (immediate) {
      if (root.parentNode) root.parentNode.removeChild(root)
      return
    }
    root.classList.add('dws-gone')
    setTimeout(function () {
      try {
        if (root.parentNode) root.parentNode.removeChild(root)
      } catch (e) {}
    }, 450)
  }

  function playHostOverlay(rawCfg, onFirstFrame) {
    if (typeof document === 'undefined' || !document.body) return false
    dismissOverlay(true)

    var cfg = sanitizeConfig(rawCfg || globalScope.__DSH_WHALE_SPLASH__)
    var root = document.getElementById(ROOT_ID)
    if (!root) {
      root = document.createElement('div')
      root.id = ROOT_ID
      document.body.appendChild(root)
    }
    root.className = 'dws-stage-host'
    root.setAttribute('data-window-drag-exclude', 'true')

    if (document.documentElement && document.documentElement.classList) {
      document.documentElement.classList.add('dws-lock')
    }

    try {
      var inst = createSplashInstance(root, cfg, {
        embedded: false,
        loop: false,
        onFirstFrame: onFirstFrame,
        onComplete: function (err) {
          if (err) {
            try { globalScope.__DSH_WHALE_SPLASH_FAILED__ = true } catch (_) {}
            dismissOverlay(true)
          } else {
            dismissOverlay(false)
          }
        }
      })
      activeOverlay = { root: root, instance: inst }
      return true
    } catch (err) {
      try { globalScope.__DSH_WHALE_SPLASH_FAILED__ = true } catch (_) {}
      try {
        if (typeof console !== 'undefined' && console.warn) console.warn('[dsh-whale-splash] startup aborted:', err)
      } catch (_) {}
      dismissOverlay(true)
      if (root.parentNode) root.parentNode.removeChild(root)
      return false
    }
  }

  function mountPreview(container, rawCfg, opts) {
    if (!container) return null
    if (container.classList) container.classList.add('dws-stage-host', 'dws-embedded')
    return createSplashInstance(container, rawCfg, {
      embedded: true,
      loop: opts && opts.loop !== undefined ? !!opts.loop : true,
      initialSec: opts && typeof opts.initialSec === 'number' ? opts.initialSec : undefined
    })
  }

  // Expose public API for Settings UI, Preview, and Automated Tests
  globalScope.__DSH_WHALE_SPLASH_API__ = {
    TIMING: TIMING,
    DEFAULTS: DEFAULTS,
    replay: function (overrideCfg, options) {
      return playHostOverlay(
        overrideCfg || globalScope.__DSH_WHALE_SPLASH__,
        options && typeof options.onFirstFrame === 'function' ? options.onFirstFrame : null
      )
    },
    skip: function () {
      dismissOverlay(false)
    },
    mountPreview: mountPreview,
    computeAdaptiveMetrics: function (w, h, cfg) {
      var wd = buildWordData((cfg && cfg.text) || DEFAULTS.text)
      var rb = measureRawWordBounds(wd)
      return computeAdaptiveMetrics(w, h, cfg, rb)
    },
    measureRawWordBounds: function (text) {
      return measureRawWordBounds(buildWordData(text))
    }
  }

  // Auto-boot when mounted into a host DSH startup page (unless skipped or preview-only)
  function autoBoot() {
    if (typeof document === 'undefined') return
    if (globalScope.__DSH_WHALE_SPLASH_SKIP__ === true) return
    if (globalScope.__DSH_WHALE_SPLASH_MANUAL_ONLY__ === true) return
    if (globalScope.__DSH_WHALE_SPLASH_LOADED__ === true) return
    globalScope.__DSH_WHALE_SPLASH_LOADED__ = true

    var cfg = sanitizeConfig(globalScope.__DSH_WHALE_SPLASH__)
    if (!cfg.enabled) {
      dismissOverlay(true)
      return
    }
    try {
      if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        dismissOverlay(true)
        return
      }
    } catch (e) {}

    function markPlayed() {
      try {
        if (cfg.mode === 'session' && globalScope.sessionStorage) {
          globalScope.sessionStorage.setItem('dsh-whale-welcome-splash:shown', '1')
        } else if (cfg.mode === 'daily' && globalScope.localStorage) {
          globalScope.localStorage.setItem('dsh-whale-welcome-splash:day', localDayKey(new Date()))
        }
      } catch (e) {}
    }

    var start = function () { playHostOverlay(cfg, markPlayed) }
    if (document.body) {
      start()
    } else {
      document.addEventListener('DOMContentLoaded', start, { once: true })
    }
  }

  autoBoot()
})(typeof window !== 'undefined' ? window : globalThis)
