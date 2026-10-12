# 天机学堂

[![CI](https://github.com/OWNER/REPO/actions/workflows/ci.yaml/badge.svg)](https://github.com/OWNER/REPO/actions/workflows/ci.yaml)

> ⚠️ 徽章里的 `OWNER/REPO` 要替换成本仓库的实际地址，否则图片会 404。

复刻黑马「天机学堂」的前端项目，基于 **Vue 3 + TypeScript + Vite+ + PrimeVue** 构建。
由老项目 `tj-protal`（Vue 3 + Element Plus）迁移而来，迁移过程中完成了技术栈现代化、
SEO、多语言、移动端适配与工程化建设。

- **前端**：本仓库（88 个 `.vue`，74 个页面/组件级路由）
- **后端**：`TJ_Project_Api`（23 个 Maven 模块的 Spring Cloud 微服务，独立仓库）

---

## 技术栈

| 类型        | 技术                                                                                  |
| :---------- | :------------------------------------------------------------------------------------ |
| 框架        | Vue 3.5、TypeScript、Vite+（`vp` 统一工具链）                                         |
| 路由与状态  | Vue Router 5、unplugin-vue-router（文件式路由）、Pinia 4、pinia-plugin-persistedstate |
| UI 与交互   | PrimeVue 5、@primeuix/themes、GSAP、vue-hooks-plus、primeicons                        |
| 样式        | UnoCSS 66（原子化）、SCSS、postcss-pxtorem                                            |
| 国际化      | vue-i18n 11（含语言懒加载）                                                           |
| SEO         | @unhead/vue 3、自研 `usePageSeo`、`scripts/vite-plugin-seo-files.ts`                  |
| 网络        | Axios                                                                                 |
| 时间 / 工具 | dayjs、qs、js-sha3                                                                    |
| 工程化      | Vite+、Oxlint、Oxfmt、Vitest、Playwright、GitHub Actions、Dependabot                  |

> **TypeScript 编译器**：本仓库通过 `pnpm-workspace.yaml` 的 `overrides` 换成了
> [`typescript-native-bridge`](docs/typescript-native-bridge.md)（tsgo 内核）。
> ⚠️ 它会报出 67 个官方 TypeScript 不报的诊断，**接入前请先读那份文档**。

---

## 快速开始

```bash
pnpm install
pnpm dev            # 开发服务器，默认 http://localhost:5173
```

> 后端 `TJ_Project_Api` 未启动时所有请求都会失败 —— 每个页面都做了
> loading + 空状态 + 安全默认值的降级处理，界面不会白屏，但不会有数据。

---

## 常用命令

```bash
# 开发 / 构建
pnpm dev            # 开发服务器（vp dev）
pnpm build          # 类型检查 + 生产构建（并行）
pnpm build-only     # 只构建
pnpm preview        # 预览构建产物（4173）

# 质量（CI 用的就是 check）
pnpm check          # 格式 + Lint + 类型检查，一次跑完
pnpm check:fix      # 同上，并自动修复
pnpm type-check     # 只做类型检查（app / node / vitest 三个工程）
pnpm lint           # 只做 Lint
pnpm format         # 只做格式化

# 测试
pnpm test:unit      # Vitest（vp test）
pnpm test:e2e       # Playwright
```

> 仓库配置了 staged hook（`vp check --fix`），提交前会自动跑一遍。
> 建议本地也手动跑一次 `pnpm check`。

---

## 目录结构

```txt
src
├── api                 # 接口层（按 tj-* 微服务拆分，全量 TS 类型）
├── assets              # 静态资源（scss / iconfont / 图片）
├── components          # 全局公共组件（Header / Footer / LanguageSwitch …）
├── composables         # 组合式函数（usePageSeo）
├── config              # 站点配置（seo / proxy / global / style）
├── layouts             # 全局布局（Header + router-view + Footer）
├── locales             # 多语言（messages 契约 / zh-CN / en-US / index）
├── pages               # 页面（文件式路由，pages/** 决定路由表）
│   └── <页面>/          # 每个页面可带 components/ 与 types/ 子目录
├── router              # 路由组装（build-routes.ts 纯函数 + 守卫）
├── stores              # Pinia 状态管理
├── utils               # 通用工具（request / tool / progress / primevue-feedback）
├── App.vue
└── main.ts

docs/                   # 文档（见文末索引）
scripts/                # 构建期插件（SEO 产物生成）
e2e/                    # Playwright 端到端测试
```

---

## 开发约定

完整规范见 [`docs/migration-conventions.md`](docs/migration-conventions.md)，要点：

- **Vue 文件块顺序固定**：`<script setup lang="ts">` → `<template>` → `<style>`（需要才写）。
- **样式优先 UnoCSS**：老项目的原子类已改写成 `uno.config.ts` 的 shortcuts
  （`fx-*` / `bt-*` / `ft-*` / `pd-*` …）；颜色只用语义色名（`main` / `ink` / `surface` / `danger` …）。
- **没有配置 auto-import**：所有 Vue API 必须显式 `import`。
- **禁止 `any`**。
- **接口**：响应拦截器返回整个 `{ code, msg, data }`，取数据用 `res?.data`；
  错误提示由拦截器统一处理，业务代码不再逐个 catch 弹提示。
- **优先用 `vue-hooks-plus`**：数据请求用 `useRequest`（配 `formatResult: unwrapData`）、
  布尔状态用 `useBoolean`、防抖用 `useDebounceFn`、定时器用 `useInterval`、
  防重复提交用 `useLockFn` —— 不要再手写等价的 `ref + try/catch/finally`。

---

## 移动端适配

桌面端为主形态（设计稿按 1200px 容器），断点共 **三档**：

| 视口         | 行为                             |
| :----------- | :------------------------------- |
| ≥ 1220px     | `.container` 固定 `1200px` 居中  |
| 768 – 1219px | 容器占满，左右各 24px            |
| < 768px      | 移动端形态：容器占满 + 16px 留白 |

**栅格降级写三档**，不是简单的"桌面/手机"两档：

```html
<div class="grid grid-cols-4 gap-20px max-md:(grid-cols-2 gap-12px) max-sm:grid-cols-1"></div>
```

其余变化：表格改卡片列表、Header 折叠为汉堡菜单 + 右侧抽屉、页脚由左右分栏改为上下堆叠。

判断"某处有没有适配"不能只数 `max-md:` —— 两种写法都合法：
`md:`（移动端为基准形态，如 Header 的汉堡）与 `max-md:`（桌面为基准，窄屏收敛）。

样式全部走 UnoCSS 断点变体；px 由 `postcss-pxtorem`（rootValue 16）转 rem。
⚠️ 媒体查询不参与转换，所以断点里的 768 是真实 px，不会随根字号漂移。

---

## 多语言

已接入 **vue-i18n**，基础设施 + 外壳（Header / Footer / 切换器）完成国际化，支持中英切换。

- 目录：`src/locales/`
- **漏翻译 = 编译错误**：`messages.ts` 定义结构契约，各语言文件用 `satisfies MessageSchema` 约束
- 语言包**懒加载**（英文独立分包，不进首屏）
- 切换时同步 `<html lang>` / dayjs / PrimeVue 内置文案 / localStorage

完整说明（含"怎么加一门语言"）见 [`docs/i18n.md`](docs/i18n.md)。

---

## SEO

| 职责                                       | 位置                                            |
| :----------------------------------------- | :---------------------------------------------- |
| 站点级配置（站点名、默认图、社交账号）     | `src/config/seo.ts`                             |
| 页面级声明                                 | `src/composables/usePageSeo.ts` + 各页 `seo.ts` |
| 构建期产物（`robots.txt` / `sitemap.xml`） | `scripts/vite-plugin-seo-files.ts`              |

索引策略分三类：**公开可索引**、**受保护页**（`noindex`，如个人中心）、
**不索引页**（登录/支付等，且不声明 canonical）。

站点根地址通过 `VITE_SITE_URL` 注入（见 `.env.example`）：

```bash
# .env.local
VITE_SITE_URL=https://www.example.com
```

未配置时构建仍会成功，只是不生成 `sitemap.xml`，`robots.txt` 里也不会有 `Sitemap` 行。

---

## 测试

| 类型     | 命令             | 现状                                                                               |
| :------- | :--------------- | :--------------------------------------------------------------------------------- |
| 单元测试 | `pnpm test:unit` | **34 个用例**，覆盖路由组装、SEO、UnoCSS 类名有效性、布局渲染、vue-hooks-plus 行为 |
| 端到端   | `pnpm test:e2e`  | Playwright 冒烟：首页可打开、未知路径落 404                                        |

测试环境垫片在 `src/__tests__/setup.ts`（补齐 jsdom 缺失的 `window.matchMedia`，
PrimeVue `Select` 挂载时会调用它）。

---

## 持续集成

工作流：[`.github/workflows/ci.yaml`](.github/workflows/ci.yaml)，配套复合 Action
[`.github/actions/setup/action.yml`](.github/actions/setup/action.yml)。

**触发**：`push` 到 `main` / `master`、所有 `pull_request`、手动 `workflow_dispatch`。

**全局设置**：

| 配置          | 值                                                                | 为什么                                    |
| :------------ | :---------------------------------------------------------------- | :---------------------------------------- |
| `permissions` | `contents: read`                                                  | 最小权限。CI 只读代码，多余权限是纯风险面 |
| `concurrency` | `${{ github.workflow }}-${{ github.ref }}` + `cancel-in-progress` | 连续推送时取消上一次未完成的运行          |
| `env`         | `NODE_VERSION=24`、`PNPM_VERSION=12.10.1`                         | 与 `package.json` 的 engines 保持一致     |

**六个 job**：

| Job       | 名称         | 内容                                                                                                                               | 超时   |
| :-------- | :----------- | :--------------------------------------------------------------------------------------------------------------------------------- | :----- |
| `quality` | 代码质量     | `pnpm run check`（= `vp check`：格式 + Lint + 类型检查）                                                                           | 10 min |
| `test`    | 单元测试     | `pnpm run test:unit -- --run`                                                                                                      | 15 min |
| `build`   | 生产构建     | `build-only` + **产物校验**（`dist/index.html`、`dist/robots.txt`，配了 `VITE_SITE_URL` 时还要 `dist/sitemap.xml`）+ 上传 artifact | 15 min |
| `e2e`     | 端到端测试   | 缓存 Playwright 浏览器 → 安装 → 构建 → `test:e2e` → 上传报告                                                                       | 20 min |
| `audit`   | 依赖安全审计 | `pnpm audit --audit-level=high`，**`continue-on-error`（不阻断合并）**                                                             | 10 min |
| `ci-ok`   | **聚合门禁** | `needs: [quality, test, build, e2e]` + `if: always()`，汇总各 job 结果                                                             | 5 min  |

**几个刻意的设计**：

1. **setup 抽成复合 Action**：三个 job 原本各自复制同一套「装 pnpm → 装 Node → 装依赖」，
   改一处要改三处，漏一处就是"本地绿、CI 红"。⚠️ 复合 Action 在**当前仓库**里，
   所以调用方必须先 `actions/checkout`。
2. **`ci-ok` 聚合门禁**：分支保护只需要勾**这一个** check，将来加减 job 不用回头改仓库设置。
   用 `if: always()` + 检查 `needs.*.result`，保证"上游被取消"也能正确判定为不通过。
3. **`audit` 不阻断**：`pnpm audit` 会因为上游刚爆出的漏洞而红，那种红与本次改动无关，
   阻断合并只会逼人"习惯性重跑"。它独立成 job 且不在 `ci-ok` 的 `needs` 里。
4. **`persist-credentials: false`**：本工作流不推送任何东西，不把 token 留在 `.git/config`。
5. **e2e 的浏览器安装与 `playwright.config.ts` 的 `projects` 必须一致** ——
   只装 chromium 而配置里启用了 firefox/webkit，会报"Executable doesn't exist"，
   看起来像测试失败，其实是浏览器没装。
6. **`--frozen-lockfile`**：lock 与 `package.json` 不一致时**直接失败**，
   而不是悄悄改 lock 后跑出一个"本地不会出现"的依赖树。

**依赖自动更新**：[`.github/dependabot.yml`](.github/dependabot.yml) ——
npm 与 GitHub Actions 每周检查，补丁/次版本**分组**成单个 PR（否则一周十几个 PR 没人看），
主版本不分组（要逐个 review 破坏性变更）。`vite` / `vite-plus` / `typescript` / `vue-tsc`
被 exclude，因为它们跟随 Vite+ 工具链版本，单独升级会与 `vp` 的版本约束打架。

### 需要在仓库里配置

1. **`VITE_SITE_URL`**：`Settings → Secrets and variables → Actions → Variables`
2. **分支保护**：`Settings → Branches`，把必需检查设为 **`CI 全部通过`**（`ci-ok`）

> ℹ️ 无需配置 `paths` 过滤：`tj-protal/` 与 `TJ_Project_Api/` 都不在本仓库的版本控制里
> （`git ls-files` 里没有它们），PR 不可能只改到它们。这也顺带避免了
> 「PR 只改文档 → CI 被 skip → 必需检查一直 pending → 无法合并」这个经典陷阱。

---

## 后端与接口

接口地址由 `src/config/proxy.ts` + `import.meta.env.MODE` 决定
（`development` / `test` / `product` / `mock`）。

后端为 `TJ_Project_Api`（23 个 Spring Cloud 微服务模块，网关 10010，业务路径统一 `/v2/*`）。
两侧接口已做过交叉核对：**前端调用的接口后端全部存在**。

---

## 文档索引

| 文档                                                                   | 内容                                                                           |
| :--------------------------------------------------------------------- | :----------------------------------------------------------------------------- |
| [`docs/migration-conventions.md`](docs/migration-conventions.md)       | **迁移规范**（§1–§12）：技术栈对照、组件映射、UnoCSS 约定、接口约定、id 精度等 |
| [`docs/migration-features.md`](docs/migration-features.md)             | **迁移功能清单**：按模块的功能状态（已完成 / 有意简化 / 未实现）               |
| [`docs/i18n.md`](docs/i18n.md)                                         | 多语言实现：目录职责、同步了哪些东西、**怎么加文案 / 怎么加语言**              |
| [`docs/typescript-native-bridge.md`](docs/typescript-native-bridge.md) | TypeScript 编译器替换：接入方式、验证方法、**已知诊断与修复方案**、回滚        |

---

## 已知状态

| 项          | 状态                                                                                                             |
| :---------- | :--------------------------------------------------------------------------------------------------------------- |
| 前端门禁    | `pnpm check` / `test:unit` / `build` **全绿**                                                                    |
| 后端门禁    | 23/23 模块编译通过，85 个用例全绿                                                                                |
| TypeScript  | 已换 `typescript-native-bridge`；`pnpm type-check` 会报 67 个官方 TS 不报的诊断（**CI 不受影响**，详见对应文档） |
| i18n        | 基础设施 + 外壳已国际化；业务页面文案待逐页迁移                                                                  |
| 支付 / 短信 | 代码链路完整，**缺第三方凭证**（支付宝 `appId`、阿里云短信 AccessKey）                                           |
| 管理端      | 不在本仓库范围（本项目是学生端）                                                                                 |

---

## 许可

本项目仅用于学习与技术研究，复刻自黑马程序员「天机学堂」课程项目。
