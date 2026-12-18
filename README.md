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
dsh plugin --profile desktop add ./dsh-whale-welcome-splash-1.1.0.tgz
```

重新打开 DeepSeek Harness 后，在左侧打开 **设置 →「蓝鲸启动动画」** 即可自由定制。

### 卸载

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\uninstall.ps1
```

---

## 🔄 版本兼容性（DSH 0.2.0 ~ 0.3.x 及未来版本）

本插件从 **v1.1.0** 起针对最新 DeepSeek Harness 架构（包括 `0.3.0-rc.4`）与历史版本做了双向兼容适配：

1. **明确版本门槛（`engines.dsh: ">=0.2.0-rc.1"`）**
   - 在 `package.json` 中同时声明 `engines.dsh: ">=0.2.0-rc.1"`、`manifestVersion: 1`、可选 `peerDependencies`（同时兼容 React 18 与 React 19），以及官方图标 `./icon.svg` 与多语言展示元数据 `./locale/*.json`。
   - 不设窄上限封锁未来小版本，可平滑适配 `0.2.x`、`0.3.x` 及后续新版 DSH；旧版 `0.1.x` DSH 会在安装/插件市场发现阶段被自动拦截，避免装入后无法激活。
2. **Host 侧无阻塞与双代协议适配（`lib/index.js`）**
   - 采用 `inject = []` + 动态 `ctx.inject(['webServer'], ...)`，无 WebServer 时优雅降级为纯客户端模式，**绝不卡死在 `PENDING` 导致 DSH 触发启动失败（`StartupError`）**。
   - **双代首屏注入**：优先使用现代 DSH（Desktop `0.3.x` / Web `>=0.2.1-rc.2`）标准的非阻塞 `webserver/index-inject`（不推送阻塞启动的 `script-src`，异常时自动放行主界面）；同时保留旧版 `tapIndex` 回退，并用纯索引切片取代 `String.prototype.replace`，**彻底修复欢迎文字含 `$'` / `` $` `` / `$&` / `$$` 时触发脚本 `SyntaxError` 的问题**。
   - **双代路由鉴权**：静态资源 `/dsh-whale-splash/splash.{css,js}` 声明 `auth: 'anonymous'`，配置读写接口 `/dsh-whale-splash/config` 声明 `auth: 'required'`，同时保留 `<0.2.2-rc.2` 的 `connection.requestRejection` 信任栅栏兼容分支。
3. **Client 侧零副作用与桌面端窗口适配（`lib/client.js` / `splash.css`）**
   - 设置面板样式在 `apply(ctx)` 生命周期中挂载并随 `ctx.effect` 完整销毁，热更新/禁用不残留 DOM；适配 macOS `data-window-drag-exclude` 拖动区与 Windows 标题栏避让（`env(titlebar-area-height)`）。

---

## 🛠️ 故障排查与设置恢复

### 如果你在旧版或异常环境点过「禁用第三方插件、备份 profile patch 并重启」怎么办？

当 DSH 桌面端遇到任意启动错误时，恢复弹窗里的 **「禁用第三方插件、备份 profile patch 并重启」** 会执行 `@deepseek-ai/dsh-app-boot` 的安全恢复逻辑：

- 它**不会删除你的设置**，而是把原有配置文件 `$DSH_HOME/profiles/desktop/cordis.patch.yml` 自动备份为同目录下的 **`cordis.patch.yml.bak-<时间戳>`**，并在 `package.json` 的 `dsh.profile.bundles` 中只保留内置包。
- **恢复原有设置的步骤**：
  1. **完全退出 DeepSeek Harness Desktop**。
  2. 打开目录 `%USERPROFILE%\.dsh\profiles\desktop\`（或自定义 `DSH_HOME\profiles\desktop\`）。
  3. 找到最新生成的 `cordis.patch.yml.bak-<时间戳>` 文件，复制一份重命名覆盖回 **`cordis.patch.yml`**（如备份文件里有导致冲突的旧插件行可先删除对应条目）。
  4. 将 `dsh-whale-welcome-splash` 更新至 **v1.1.0+** 后重新启动 DeepSeek Harness Desktop 即可找回全部设置。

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
├── package.json            # DSH bundle & client 清单声明（engines.dsh / optional peers）
├── cordis.patch.yml        # Cordis profile 挂载补丁
├── icon.svg                # DSH 插件管理页官方蓝鲸图标
├── locale/
│   ├── en.json             # 英文展示元数据
│   └── zh.json             # 中文展示元数据
├── lib/
│   ├── config-schema.js    # 共享配置默认值与边界校验
│   ├── index.js            # Host 半侧（webserver/index-inject + `$`-safe tapIndex + 鉴权路由 + 原子持久化）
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
