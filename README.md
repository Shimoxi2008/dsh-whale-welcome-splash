# dsh-whale-welcome-splash

**DeepSeek 蓝鲸版 Apple 风格霓虹手写启动动画 — DeepSeek Harness (DSH) 桌面插件**

零构建、零外部依赖的标准 DSH Cordis 插件（同时兼容 `desktop` 与 `web` profile）。安装后直接在 DeepSeek Harness 的 **设置 →「蓝鲸启动动画」** 中可视化自定义欢迎文字、字体样式与字号大小，并自动适配宿主应用启动窗口尺寸。

---

## ✨ 核心特性

1. **内置可视化设置界面（设置 →「蓝鲸启动动画」）**
   - **欢迎文字内容**：首次安装默认显示 `Welcome DeepSeek`，可在设置中自由改为任意英文、中文、数字与符号。
   - **字体样式**：提供 6 种视觉风格卡片（Apple 霓虹连笔矢量、艺术书法体、极简无衬线、优雅衬线体、极客等宽体、自定义本机字体）。
   - **字号大小**：支持 `40px ~ 160px` 滑块与快捷档位（小 / 标准 / 大 / 特大）实时调节。
   - **嵌入式实时预览 + 当前窗口完整预览**：修改文字、字体或字号时，设置面板顶部的自适应画布即时刷新；点击「在当前窗口完整预览」可直接在宿主当前窗口内完整重播。
   - **播放策略**：支持启用开关、播放时机（每次会话 / 每次打开 / 每天一次）、动画倍速（`0.5× ~ 2.0×`）与点击 / `Esc` 跳过开关。
2. **严格宿主尺寸自适应（禁止强制全屏）**
   - 启动画布始终挂载在宿主应用的启动页面视口内（`width: 100%; height: 100%`），**不调用任何 `requestFullscreen()` 或强制修改窗口尺寸**。
   - 基于 `ResizeObserver` 与 `computeAdaptiveMetrics()` 动态计算安全区边距与 1:1 等比缩放：无论宿主窗口为标准桌面、紧凑小窗、竖屏分栏还是超宽扁窗，文字、光弧与蓝鲸 Logo 均自动收敛在安全区内，**零裁切、零拉伸、零比例错位**。
   - 支持播放过程中实时拖拽改变宿主窗口大小，画面平滑重排不闪烁、不中断。
3. **无侵入、可热卸载、防黑屏自愈**
   - 配置原子持久化至 `$DSH_HOME/dsh-whale-welcome-splash.json`。
   - 所有自定义路由均经过 DSH `connection.requestRejection` 信任栅栏校验。
   - 支持 Host `tapIndex` 首屏注入与客户端 `selfBoot` 双通道，内置 9 秒兜底自愈机制，绝不阻塞宿主主界面进入。

---

## 🚀 安装到 DeepSeek Harness Desktop

> 安装前请先**完全退出 DeepSeek Harness Desktop**（避免桌面端进程锁定 `desktop` profile）。

### 方式 1：从 GitHub 直接安装（最推荐，无需克隆仓库）

在终端运行：

```bash
dsh plugin --profile desktop add github:Shimoxi2008/dsh-whale-welcome-splash
```

或在 DeepSeek Harness 桌面端 **插件管理 → 添加插件** 中直接填入：

```text
github:Shimoxi2008/dsh-whale-welcome-splash
```

### 方式 2：克隆仓库后使用内置一键安装脚本（Windows）

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
```

如需同时或单独安装到 `web` profile：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1 -Profile web
```

### 方式 3：本地打包并用 `dsh plugin` 命令安装

```bash
npm pack
dsh plugin --profile desktop add ./dsh-whale-welcome-splash-1.0.0.tgz
```

重新打开 DeepSeek Harness 后，在左侧打开 **设置 →「蓝鲸启动动画」** 即可自由定制。

### 卸载

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\uninstall.ps1
```

---

## 🧪 测试与本地预览

运行全部自动化冒烟测试（Host 路由/注入/信任栅栏 + 140 组多尺寸防裁切自适应验证 + Client ModuleLoader 与设置面板挂载）：

```bash
npm test
```

本地预览多窗口自适应效果：启动任意静态服务器后访问 `preview/index.html`，可一键切换 `860×540`、`560×380`、`380×580`（竖屏分栏）、`960×320`（超宽扁窗）等模拟宿主窗口尺寸。

---

## 📁 目录结构

```text
dsh-whale-welcome-splash/
├── package.json            # DSH bundle & client 清单声明
├── cordis.patch.yml        # Cordis profile 挂载补丁
├── lib/
│   ├── config-schema.js    # 共享配置默认值与边界校验
│   ├── index.js            # Host 半侧（tapIndex 首屏注入 + HTTP 路由 + 持久化）
│   ├── client.js           # Client 半侧（设置页可视化面板 + 自举兜底）
│   ├── splash.js           # DeepSeek 蓝鲸自适应动画引擎
│   └── splash.css          # 宿主容器自适应样式（禁止强制全屏）
├── preview/
│   └── index.html          # 多尺寸宿主窗口交互式模拟预览页
├── test/
│   ├── smoke-host.mjs      # Host 路由 / tapIndex / 信任栅栏 / 持久化测试
│   ├── smoke-adaptive.mjs  # 140 组多尺寸零裁切/零变形 + 禁全屏静态审计
│   └── smoke-client.mjs    # Client ModuleLoader 与 settings.section 挂载测试
├── install.ps1             # 一键打包并安装到 DSH Desktop / Web
├── uninstall.ps1           # 一键卸载
├── LICENSE
└── README.md
```
