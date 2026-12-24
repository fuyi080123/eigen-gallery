# MATH // GALLERY — 交互式数学美学画廊

一座面向大众与数学爱好者的统一交互式数学画廊平台，致力于跳出枯燥的机械公式背诵，用高审美建筑视觉与可触摸的几何实验传递数学的本质直觉。

## 常设展馆

- **总览大厅 (`index.html`)**：全站策展入口，WebGL 3D 全息雕塑 + 动态地形等高线 + 常设展馆蓝图总览。
- **VOL. 01 · 线性代数 (`linear.html`)**：6 块可触摸几何展板（张成空间、矩阵变换、行列式面积缩放/翻转、特征向量不动轴、非交换组合、WebGL 3D 晶格降维坍缩）+ Transform Lab 自由实验台。
- **VOL. 02 · 傅里叶圆周之舞 (`linear.html#fourier`)**：深曜石暗馆，支持鼠标 / 触控 / Apple Pencil 自由手绘并实时计算离散傅里叶变换（DFT）旋转圆轮重构。
- **VOL. 03 · 微积分的流动本质 (`calculus.html`)**：10 块严格 1:1 书面理论 × 现实工程双镜展板 + Flux Lab 双滤镜实验台 + Phase Flow 微分方程流场馆。

## 核心特性

- **克莱因蓝建筑画廊美学**：以国际克莱因蓝 (`#002FA7`)、建筑冷白 (`#F3F4F6`) 与深曜石黑 (`#090C12`) 构建克制肃穆的数字策展体验。
- **全端三档适配（桌面 · iPad · 手机）**：桌面与 iPad 横屏保留锁定横向巡展走廊，iPad 竖屏采用画布优先 + 原生水平 Snap（支持 Apple Pencil 防掌误触），手机竖屏切换为纵向画册流。
- **零构建依赖 · 120fps 引擎**：纯原生 ES Modules + WebGL / GLSL + Canvas 2D + Web Audio API。

## 本地运行

```bash
node server.mjs
```

然后访问 [http://localhost:4173](http://localhost:4173)。
