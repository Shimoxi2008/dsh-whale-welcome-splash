# dsh-whale-welcome-splash

DeepSeek 蓝鲸版 Apple 风格霓虹手写启动动画，适用于 DeepSeek Harness（DSH）的 Desktop 与 Web profile。安装后可在 **设置 →「蓝鲸启动动画」** 中可视化定制欢迎文字、字体、字号、播放时机、倍速与跳过行为。

---

## 功能与设计

### 界面预览

**实时预览与欢迎文案**：在设置页直接看到霓虹手写效果，可切换预设或输入自定义文案。

![实时自适应预览与欢迎文案设置](docs/media/settings-live-preview.png)

**字体、字号与播放设置**：六种字体风格、40–160px 字号、播放时机、倍速与跳过选项集中在同一面板。

![字体样式、字号与播放行为设置](docs/media/settings-font-and-size.png)

### 动画预演

以下视频由本仓库 v1.2.0 的真实动画引擎逐帧渲染：**1280×720、60fps、约 9.7 秒、H.264 MP4（无音轨）**。示例文案为「Welcome 石墨烯」，使用 Apple 霓虹连笔样式。点击封面即可播放或下载视频。

[![点击播放 DeepSeek 蓝鲸启动动画预演](docs/media/dsh-whale-splash-demo-poster.jpg)](docs/media/dsh-whale-splash-demo.mp4)

▶ **[播放 / 下载动画预演视频（MP4，约 1.2 MB）](docs/media/dsh-whale-splash-demo.mp4)**

### 设计要点

1. **可视化设置**
   - 欢迎文字：按 Unicode 码点最多 48 个字符，支持中英文、数字与符号。
   - 字体：霓虹连笔、书法体、无衬线、衬线、等宽体、自定义本机字体。
   - 字号 40–160px，按宿主视口安全区等比收敛；支持嵌入式实时预览与当前窗口完整预览。
   - 播放时机：每次会话 / 每次打开 / 每天一次；倍速 0.5×–2.0×；允许点击、Esc、空格或按钮跳过。
2. **只占宿主视口**
   - 不调用全屏或改窗口尺寸 API；使用 `ResizeObserver` 自适应。
   - “每天一次”按本机本地日历日计算；系统启用“减少动态效果”时自动跳过装饰动画。
3. **启动失败不遮挡主界面（v1.2.0）**
   - 初始化失败、Canvas 不可用、某一帧抛错都会由统一错误出口清理遮罩、解除滚动锁并写入失败标记；异常会以 `dsh-whale-splash` 前缀记录到控制台。
   - “本次会话已播放 / 今天已播放”只在首帧成功后记录，避免渲染失败被误当成已播放。
   - 首屏脚本尚未加载时仍保留 9 秒引导检查；动画一旦接管，由动画实例自身的生命周期负责恢复，不再依赖提前被清掉的 CSS 类。
4. **为低性能设备控制成本（v1.2.0）**
   - 主绘制缓冲按总像素预算限制 DPR，避免 2×/4K 视口把每张 Canvas 扩成数千万像素。
   - 非矢量文字模式才分配排版缓冲；矢量模式释放未使用的全尺寸缓冲。
5. **配置可靠保存**
   - 配置存于 `$DSH_HOME/dsh-whale-welcome-splash.json`。
   - 先写独立临时文件再原子重命名；Windows 文件锁重试耗尽时返回错误并保留旧配置，不再原地覆盖。
   - 超过 64KiB 的配置请求返回 413；故障或中断请求不会重写配置。

---

## 安装

> 安装前建议完全退出 DeepSeek Harness Desktop，避免运行中的进程占用 profile。

在 DSH 插件管理中选择本仓库，或在终端运行：

```bash
dsh plugin --profile desktop add github:Shimoxi2008/dsh-whale-welcome-splash
```

Windows 本地克隆后也可运行：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
```

Web profile 使用 `.\install.ps1 -Profile web`。本地打包安装：

```bash
npm pack
dsh plugin --profile desktop add ./dsh-whale-welcome-splash-1.2.0.tgz
```

重新打开 DSH，在 **设置 →「蓝鲸启动动画」** 中调整。卸载可运行 `uninstall.ps1` 或使用插件管理页。

---

## 兼容范围

`v1.2.0` 的包声明：

```json
{
  "engines": {
    "node": ">=20",
    "dsh": ">=0.3.0-rc.3 <0.4.0"
  }
}
```

- 本地验证运行时：DSH `0.3.0-rc.4`（Desktop，Windows）。该范围的同代 `0.3.x` 采用相同的客户端插槽、`webserver/index-inject` 与路由鉴权接口。
- 不再宣称兼容 `0.2.x`：其 Web 组合没有本插件客户端清单所需的独立 `@deepseek-ai/dsh-client-ui-slots` 行。
- 声明了上界 `<0.4.0`：未来 DSH 若改变扩展接口，应先适配、验证并更新此范围与测试，不由旧版自动放行。
- `engines.dsh` 是 DSH 的准入门槛，优先于 peer 依赖；React peer 范围为 `^18.2.0 || ^19.0.0`，DSH 相关 peer 均为可选。

---

## 路由、注入与降级

- Host 以 `inject = []` 激活，再动态注入 `webServer`；缺少 WebServer 的 profile 不会因静态依赖长期挂起。
- 现代 DSH 使用结构化 `webserver/index-inject`：样式、只读配置 global、无拖拽遮罩节点及非阻塞加载脚本。加载脚本不推送阻塞首屏的 `script-src`。
- 旧载体保留纯索引切片的 `tapIndex` 回退；欢迎文字中的 `$'`、`` $` ``、`$&`、`$$`、`</script>` 等不会再被替换模式解释。
- 静态 `splash.css` / `splash.js` 使用 `auth: 'anonymous'`；读取或修改配置的 `/dsh-whale-welcome-splash/config` 使用 `auth: 'required'`。旧版若提供 `connection.requestRejection` 则继续调用。
- 配置读取失败时，客户端自举跳过动画，不套用“已启用”的默认值伪造播放；已保存配置的读取只返回规范化后的固定字段。

---

## 如果已经点过 DSH 的恢复按钮

DSH 桌面端遇到致命启动错误时会显示原生恢复对话框。其中 **「禁用第三方插件、备份 profile patch 并重启」** 不只关闭某一个插件：

1. 把 `$DSH_HOME/profiles/desktop/cordis.patch.yml` 改名为同目录的 `cordis.patch.yml.bak-<时间戳>`。
2. 把 `package.json` 的 `dsh.profile.bundles` 写回核心 `DESKTOP_BUNDLES`。
3. 安装包、任务/会话数据、home 级 patch 与插件自己的 `$DSH_HOME/dsh-whale-welcome-splash.json` 不属于这次清理对象。

默认 `DSH_HOME` 是 `%USERPROFILE%\.dsh`；自定义过 `DSH_HOME` 时到对应目录查找。建议按以下顺序恢复：

1. **完全退出 DSH，先备份整个 profile。** 保留当前 `cordis.patch.yml`、最新 `.bak-*` 与 `package.json`，不要覆盖或删除现场。
2. 在隔离副本里比较旧 patch 与当前核心配置，先恢复模型、界面等核心设置；把第三方插件的 `bundles` 项分批加回 `package.json` 或通过设置界面逐个启用。
3. 安装已修复的 `v1.2.0+`，确认普通启动、设置页、跳过动画与一次完整播放均正常，再按需恢复第三方插件配置。
4. **只还原 `cordis.patch.yml` 不会恢复第三方启用列表**；整份覆盖旧 patch/旧 `bundles` 也可能让原来的致命错误再次出现。

---

## 测试与本地预览

```bash
npm test
```

自带零依赖冒烟测试覆盖 Host 路由/鉴权/注入/配置边界、Client ModuleLoader 与样式销毁、140 组尺寸/字号安全区。浏览器回归覆盖初始化异常、首帧后异常、配置失败自举、字体回退、本地日期与高 DPI 性能，详见 `CHANGELOG.md` 的验证记录。也可在本地静态服务器打开 `preview/index.html` 查看多尺寸预览。

真实浏览器回归需先安装开发依赖，并准备本机 Chrome 或 Edge（非标准路径时设置 `CHROME_PATH`）：

```bash
npm install
npm run test:browser
```

---

## 目录

```text
dsh-whale-welcome-splash/
├── package.json
├── cordis.patch.yml
├── icon.svg
├── locale/{en,zh}.json
├── lib/
│   ├── config-schema.js
│   ├── index.js
│   ├── client.js
│   ├── splash.js
│   └── splash.css
├── preview/index.html
├── docs/media/
│   ├── settings-live-preview.png
│   ├── settings-font-and-size.png
│   ├── dsh-whale-splash-demo.mp4
│   └── dsh-whale-splash-demo-poster.jpg
├── test/
│   ├── smoke-host.mjs
│   ├── smoke-client.mjs
│   ├── smoke-adaptive.mjs
│   └── browser-regressions.cjs
├── install.ps1
├── uninstall.ps1
├── CHANGELOG.md
├── LICENSE
└── README.md
```
