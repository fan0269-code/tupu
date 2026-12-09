# 途谱 · 学习路线

输入一句想法，得到一条以可验证作品收尾、每天知道下一步、可以随反馈调整的个人学习路线。

## 运行

```bash
npm install
npm run dev          # 本地开发，默认 http://127.0.0.1:5173
npm run build        # 完整站点：应用 + 内容页（SSG）到 dist/
npm run build:app    # 仅应用
npm run build:content# 仅内容页（领域落地页、文章、FAQ 等静态 HTML）
npm run build:single # 单文件产物 dist/index.html，可直接双击打开
npm run preview      # 预览构建结果
npm run typecheck    # TypeScript 检查
npm run test         # Vitest 单测
```

前后端均无服务：路线、进度与复盘以浏览器 IndexedDB（Dexie）为主存储，localStorage 只保留启动快照；AI 为可选的浏览器直连，不配置时规则引擎完整可用。

## 内容站（SEO / 营销）

`npm run build` 会额外用 SSG 脚本生成静态内容页，爬虫可完整索引：

```
dist/
  index.html            SPA 应用（首页）
  routes/               领域索引 + 10 个领域落地页 + 28 个子领域场景页（含 HowTo/FAQ JSON-LD）
  guides/               方法论文章索引 + 15 篇文章（含 Article JSON-LD）
  templates/            路线模板库（一键预填生成）
  faq/  about/          产品价值页
  sitemap.xml robots.txt llms.txt llms-full.txt 404.html
  og/                   OG 分享图（npm run build:og 生成，best-effort）
```

- 内容源：`content/domains/`（per-domain SEO 数据）、`content/guides/*.md`、`content/templates.ts`、`content/site.config.ts`（全站 FAQ + SITE_ORIGIN/SITE_BASE 配置）。
- 路线结构内容始终从 `src/domain/catalog/legacy-domains.json` 读取（单一事实源），content/ 只放差异化文案。
- 部署前设置环境变量：`SITE_ORIGIN=https://你的域名`（必填，canonical/sitemap 依赖）与 `SITE_BASE=/`（默认根路径）。
- 内容页 CTA 链接 `/?idea=...&autostart=1`；SPA 在 `src/app/bootstrap.ts` 解析并预填/自动提交，提交后清除 query。

## 使用闭环

1. **输入想法**：一句自然语言 + 每周可投入小时数。检测到时间、截止日、水平、结果时自动采用；不明确时进入澄清。
2. **判读**：领域 / 水平 / 结果 / 截止 / 每周投入逐字段展示来源、置信度与原文证据。
3. **制定计划**：5 阶段路线，每阶段有目标、概念、任务、产出物、验收标准、四维 rubric 与检查点；`zero / some / exp` 会得到不同的任务与项目。
4. **执行跟踪**：今日视图给出“下一步”，支持勾选、任务档案、计时 / 手动分钟、笔记、跳过与阶段自评；任务按周容量排期。
5. **反馈优化**：周复盘、节奏 / 难度 / 时间反馈、拆分 / 移除 / 跳过任务、目标修改、从本周重排；已完成任务始终受保护，每次改动写修订日志并可一步撤销。

## 目录

```
src/
  domain/     判读、领域目录、路线生成、排期、反馈、Zod schema
  ai/         OpenAI 兼容客户端、prompt、输出校验、diff、缓存
  state/      Zustand store、localStorage 迁移与导入导出
  views/      Landing / Thinking / Analysis / Today / Route / Review
  components/ 顶栏、抽屉、弹窗、任务行、进度环、热力图、截止提示
  styles/     设计 token、v1 基础样式、应用层样式
content/    内容站源数据（domains/guides/templates/site.config）
scripts/    SSG 构建脚本（content/build.ts + 页面模板 + SEO 工具）
tests/      领域、AI、存储、XSS 与内容站单测
reference/  v1 单文件备份，仅作对照
```

## AI 设置与隐私

- 支持任何 OpenAI 兼容 `/chat/completions` 端点（DeepSeek / OpenAI / Moonshot / Ollama / 自定义）。
- 只允许 `https://`，以及本机 `http://localhost` / `http://127.0.0.1`。
- API key 默认只存 `sessionStorage`；勾选“记住”才写入 localStorage。导出文件永远不包含 key、baseUrl 或缓存。
- 调用前明确提示：发送原始想法、规则判读与领域枚举，不发送进度、笔记或密钥。
- AI 只返回待确认 patch：逐字段 / 逐操作预览后才能应用；校验失败、超时、401/429/5xx 或网络拦截时自动保留规则结果。

## 数据

- **分层持久化**：IndexedDB（Dexie，`src/state/idb.ts`）是权威主存储；localStorage 保留为启动快照（同步可读）。写入双写；首次打开时 localStorage 数据自动迁移到 IDB；启动时快照先渲染、IDB 异步 hydrate（若 IDB 数据更新则覆盖）。
- 主键 `tupu.route.v2`；旧版 `tupu.learning.route.v1` 自动迁移，迁移前写 `tupu.backup.v2`。
- 导入前校验结构，失败不改变现有数据；清除数据需二次确认。
- 单条活跃路线；数据结构保留扩展位，但本轮不做多路线 UI。

## PWA

- `vite-plugin-pwa` 生成 service worker（`dist/sw.js`）与 manifest（`dist/manifest.webmanifest`），autoUpdate 注册（`dist/registerSW.js`）。
- 应用壳离线可用；内容站页面（routes/guides/...）是真实静态文件，SW 按网络优先（navigateFallbackDenylist）。
- 图标由 `npm run build:icons` 从 `public/favicon.svg` 生成（192/512/180/32）。

## 已知边界

- 不做账号、云同步、推送、日历同步、后端代理与密钥托管。
- 不做流式 AI 响应，AI 不会自动应用补丁。
- 字体来自 Google Fonts；离线时回退系统字体，功能不受影响。
