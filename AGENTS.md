---
description: MATH // GALLERY 项目灵魂、架构地图、审美红线、120fps 性能铁律与锁定声学规范（所有分支与子工作树必读）
---

# MATH // GALLERY — 项目开发规范与审美宪章

所有在本仓库任意分支与子工作树（Worktree）中开展的迭代、新展馆（如概率论、拓扑等）或重构，在动手修改代码前必须先遵守以下全部规范，确保全站始终保持一贯的高审美画廊质感、肃穆的交互气质与 120fps 丝滑帧率，绝不掉价、绝不回退。

---

## 一、技术架构与核心文件地图

- **GitHub 仓库**：`https://github.com/fuyi080123/math-gallery`（`main` 分支自动部署 GitHub Pages：`https://fuyi080123.github.io/math-gallery/`）
- **零构建依赖铁律**：纯原生 ES Modules + HTML5 Canvas 2D + 原生 WebGL / GLSL + Web Audio API + 原生 CSS3。除非用户明确要求，严禁引入打包器、CSS 框架或重型 UI 依赖。
- **本地运行**：`node server.mjs`（默认端口 `4173`，支持 `PORT` 环境变量；多分支并行预览时请指定不同 `PORT` 避让已占用端口）。
- **核心文件地图**：
  - `index.html`：`MATH // GALLERY` 总览大厅（开场快门幕布 → 全息总览首屏 → 常设展馆蓝图入口 → 策展宣言 → 页脚）
  - `linear.html`：VOL. 01 线性代数（6 块交互展板 + Transform Lab）与 VOL. 02 傅里叶圆周之舞暗馆
  - `calculus.html`：VOL. 03 微积分的流动本质（10 块 1:1 书面×现实双镜展板 + Flux Lab + Phase Flow 微分方程流场馆）
  - `styles/gallery.css`：全站共享瑞士杂志网格排版、三档响应式（桌面/iPad/手机）与深浅对比视觉系统
  - `styles/hub.css` / `styles/calculus.css`：总览大厅与微积分展馆增量样式
  - `src/viewportUtils.js`：全端视口分档、Safari resize 防抖、WebGL 移动端 DPR 分级、触控隐形热区放大与 Apple Pencil 防掌误触工具层
  - `src/scrollEngine.js`：帧率无关指数衰减阻尼滚动引擎（`current += (target - current) * (1 - exp(-λ·dt))`，触屏尊重原生 120Hz 惯性）
  - `src/contourField.js`：纯 GPU WebGL 片元着色器渲染的 2D Simplex Noise 动态地形等高线 + 建筑几何辅助线
  - `src/hologramHero.js` / `src/calculusHero.js`：WebGL 3D 球谐全息雕塑与微分流形雕塑
  - `src/linearAlgebraCanvas.js` / `src/lattice3D.js` / `src/fourierCanvas.js`：VOL. 01 / VOL. 02 交互引擎
  - `src/calculusPlates.js` / `src/calculusRealLife.js` / `src/calculusLab.js` / `src/calculusPhase.js`：VOL. 03 微积分交互引擎
  - `src/soundEngine.js`：Web Audio 精密声学与空灵大提琴氛围引擎（总线软限幅器 + `localStorage` 音量记忆 + 后台恢复）
  - `src/hubApp.js` / `src/app.js` / `src/calculusApp.js`：总览大厅、线代/傅里叶分馆、微积分分馆总控编排

---

## 二、核心产品哲学：肃穆的游戏感（Solemn Play）

1. **“只想玩数学，不想读数学”**：面向大众与学生降低科学门槛，以直接上手的几何交互为主，文字极度克制。严禁写成大段文字墙或传统教材风格；严谨数学定义统一收纳进默认闭合的折叠抽屉 `DEF. 数学注脚`。
2. **视觉与交互坐标**：
   - 视觉排版与非线性铺开节奏借鉴 `landonorris.com`（极简浅底 + 强主色碰撞 + 流动等高线 + 深浅对比跨页）。
   - 交互气质对标 **《纪念碑谷》× Teenage Engineering 精密光学/声学仪器**。
3. **触发即顿悟**：用极克制的「空间校准命题（Calibration）」引导用户亲手触发几何奇迹，成功后仅以 **克莱因蓝光学同心圆共振波 + 顶部校准灯点亮 + 静默展开一句顿悟注脚** 作为反馈。

---

## 三、不可违背的审美红线

- **色彩体系**（复用 `styles/gallery.css` 中的变量）：
  - 建筑画廊冷白：`#F3F4F6`（`--bg-light`）
  - 深曜石黑：`#090C12`（`--bg-dark`）
  - 国际克莱因蓝：`#002FA7`（`--klein`），暗底高亮用 `#2558FF`（`--klein-bright`）
  - 建筑警示红：`#C42847`（`--crimson`，仅用于 $\hat{\jmath}$ 及负行列式 / 坍缩 / 奇异警示）
  - **严禁**使用廉价霓虹渐变、彩虹色或无节制的高饱和配色。
- **字体排版**：
  - 衬线大标题：`Cormorant Garamond` / `Noto Serif SC`（`.serif`）
  - 极简无衬线正文：`Inter`（默认正文）
  - 等宽遥测数据角标：`JetBrains Mono`（`.mono`，配合 `font-variant-numeric: tabular-nums`）
- **严禁廉价游戏符号**：禁止弹窗祝贺、星星评分、积分连击、彩带礼花、花哨引导气泡。
- **严禁全局贴图污染**：真实图片投影功能必须严格收敛在 Transform Lab 内的专属独立开关中（默认关闭），其余展板与后续新增展馆必须保持纯净的几何线条美学。

---

## 四、性能与声学锁定基准（严禁回退）

### 120fps 性能铁律
1. **禁止高开销合成滤镜**：禁止在覆盖动态 `#contour-canvas` 的大面积卡片或容器上使用 `backdrop-filter: blur`；禁止给 WebGL 画布叠加 CSS `filter: drop-shadow`。
2. **rAF 零重排**：`requestAnimationFrame` 主循环内**严禁读取** `offsetTop`、`offsetHeight`、`scrollWidth` 等触发布局重排的属性（全部在 `resize` 时缓存）；进度条仅允许使用 GPU `transform: scaleX()`。
3. **按需渲染与视口休眠**：
   - 2D 交互画布保持脏标记（`dirty`）按需渲染，静止帧 CPU 耗时必须为 `0ms`。
   - WebGL、傅里叶、相图流场及任何新增连续动画画布必须做视口可见性门控，滚离屏幕即休眠。

### 声学参数锁定（除非用户明确要求，严禁改动）
- 所有按钮点击音保持**完全静音**。
- 拖动磁吸音：`360Hz → 150Hz` 纯正弦。
- 校准成功共振音：清透纯正弦四音微绽，**1.1 秒**钢琴制音式干脆收尾，**60%** 相对音量。
- 背景大提琴：空灵呼吸感（每句 ~4.35s + ~1.4s 混响气口），严格从 `0.0001` 静音 2 秒淡入至 `0.018`，严禁出现开篇爆音。
- 所有音频统一走 `masterGain`（悬停极简推子 + 触屏独立音量按钮 + `localStorage` 记忆）→ `DynamicsCompressorNode` 软限幅器。

---

## 五、新展馆与分支协作规范

- 新增学科卷册（如概率论、拓扑等）时，接入 `index.html` 总览大厅卡片、顶栏 `.hud-vols` 切换器与 `INDEX` 幕布菜单，直接复用 `DampedScrollEngine`、`SoundEngine`、`viewportUtils.js` 与 Calibration 静默顿悟范式，保持全站浑然一体。
- 在子工作树中开发时，所有文件改动与本地预览服务严格限定在当前工作树内，严禁越级修改主工作树；需并行预览时通过 `PORT=<空闲端口> node server.mjs` 独立启动。
