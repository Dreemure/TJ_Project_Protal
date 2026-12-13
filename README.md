# 天机学堂（学生端）

[![CI](https://github.com/Dreemure/TJ_Project_Protal/actions/workflows/ci.yaml/badge.svg)](https://github.com/Dreemure/TJ_Project_Protal/actions/workflows/ci.yaml)

复刻黑马「天机学堂」的前端项目，基于 **Vue 3 + TypeScript + Vite+ + PrimeVue** 构建。
由老项目 `tj-protal`（Vue 3 + Element Plus）迁移而来，迁移过程中完成了技术栈现代化、
SEO、多语言、移动端适配与工程化建设。

- **前端**：本仓库（89 个 `.vue`，27 个路由页面）
- **后端**：`TJ_Project_Api`（22 个 Maven 模块 / 14 个 Spring Cloud 微服务，独立仓库）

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
> 接口地址按 `import.meta.env.MODE` 从 `src/config/proxy.ts` 取（`local` 段指向网关 `http://localhost:10010`）。

### 本地学习环境登录

打开 [学生端登录页](http://localhost:5173/login)（`pnpm dev` 默认端口；若端口被占用以终端输出为准），选择「账号登录」，输入下表中的手机号和密码。

| 项目   | 默认值        |
| ------ | ------------- |
| 用户名 | `jack`        |
| 手机号 | `13500010003` |
| 密码   | `123456`      |

通过 `deploy.ps1 -DemoAccounts` 或 `kubectl apply -k k8s/local-apps` 启用本机演示配置后，用户服务会在没有学员账号时创建这个账号。新账号也能用用户名 `jack` 登录，已有账号的用户名以数据库为准。

---

## 环境变量

只列变量名、默认值与用途，不包含任何真实密钥。

| 变量            | 默认值                                                                                                                                                                       | 说明                                 |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `VITE_SITE_URL` | `.env.example` 中为 `https://www.example.com`（示例值）；未配置时回退到运行时 `location.origin`                                                                              | 构建期站点根地址，生产必须显式配置   |
| `VITE_API_HOST` | 按 `MODE` 取 `src/config/proxy.ts`：`local` 为 `http://localhost:10010`，`development` 为 `http://api.tianji.com`，`test`/`product` 为 `https://tjxt-user-t.itheima.net/api` | 构建期覆盖网关地址，末尾斜杠会被去掉 |

> 本项目没有 `.env` 入库；需要覆盖时复制 `.env.example` 为 `.env.local`，不要提交。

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

> 仓库配置了 staged hook（`vite.config.ts` 的 `staged: { '*': 'vp check --fix' }`），
> 提交前会自动跑一遍并修复格式。它只检查**暂存的文件**，
> 改动跨多个文件时建议本地完整跑一次 `pnpm check`。

---

## 目录结构

```txt
src
├── api                 # 接口层（按 tj-* 微服务拆分，全量 TS 类型）
├── assets              # 静态资源（scss / iconfont / 图片）
├── components          # 全局公共组件（Header / HeaderSearch / LanguageSwitch …）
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

docs/                   # 文档（见下方索引）
scripts/                # 构建期插件（SEO 产物生成）
e2e/                    # Playwright 端到端测试
```

逐层说明（每个目录放什么、怎么判断该放哪）见 [`docs/project-structure.md`](docs/project-structure.md)。

---

## 核心约定

完整规范见 [`docs/development-conventions.md`](docs/development-conventions.md)，最常踩的六条：

1. **Vue 文件块顺序固定**：`<script setup lang="ts">` → `<template>` → `<style>`（需要才写）。
2. **没有配置 auto-import**：`ref` / `computed` 等必须显式 `import`（编译器宏除外）。
3. **样式优先 UnoCSS**，颜色只用语义色名（`main` / `ink` / `surface` / `danger` …），不写死十六进制。
4. **禁止 `any`**；后端雪花 id 一律用 `Id`（字符串），**不要 `Number()`**（会静默截断）。
5. **接口**：响应拦截器返回整个 `{ code, msg, data }`，取数据用 `res?.data` 或 `unwrapData(res)`；
   错误提示由拦截器统一处理，业务代码不再逐个弹提示。
6. **优先用 `vue-hooks-plus`**：数据请求用 `useRequest`（配 `formatResult: unwrapData`）、
   布尔状态用 `useBoolean`、防抖用 `useDebounceFn`、跨会话小状态用 `useLocalStorageState`。
   ⚠️ 它的边界与易错点（`Readonly<Ref>` 不能 `v-model`、`useDebounceFn` 返回对象等）见规范 §6。

---

## 需要在仓库里配置

| 项              | 位置                                                   | 说明                                                   |
| :-------------- | :----------------------------------------------------- | :----------------------------------------------------- |
| `VITE_SITE_URL` | Settings → Secrets and variables → Actions → Variables | 站点根地址；未配置时构建仍成功，但不生成 `sitemap.xml` |
| 分支保护        | Settings → Branches                                    | 必需检查设为 **`CI 全部通过`**（汇总检查 `ci-ok`）     |

---

## 文档索引

完整索引见 [`docs/README.md`](docs/README.md)。

| 文档                                                              | 讲什么                                                                               |
| :---------------------------------------------------------------- | :----------------------------------------------------------------------------------- |
| [`development-conventions.md`](docs/development-conventions.md)   | **开发规范**：代码风格、目录与命名、UnoCSS 与色板、接口约定、id 精度、hooks 使用边界 |
| [`project-structure.md`](docs/project-structure.md)               | 目录结构逐层说明与判断标准                                                           |
| [`mobile-adaptation.md`](docs/mobile-adaptation.md)               | 移动端适配：三档断点、栅格降级、px→rem、写法辨析                                     |
| [`seo.md`](docs/seo.md)                                           | SEO：三层配置、索引策略三分类、结构化数据、构建期产物                                |
| [`i18n.md`](docs/i18n.md)                                         | 多语言：三条铁律、切换语言同步了什么、怎么加文案 / 加语言                            |
| [`testing.md`](docs/testing.md)                                   | 测试：单测覆盖、UnoCSS 类名校验原理、e2e 的边界                                      |
| [`continuous-integration.md`](docs/continuous-integration.md)     | CI：六个 job、设计取舍、**排查手册**、需要配置什么                                   |
| [`typescript-native-bridge.md`](docs/typescript-native-bridge.md) | TypeScript 编译器替换：接入、验证、已知 67 个诊断、回滚                              |
| [`migration-conventions.md`](docs/migration-conventions.md)       | 迁移规范：Element Plus → PrimeVue 对照、逐页迁移清单                                 |
| [`migration-features.md`](docs/migration-features.md)             | 迁移功能清单：已完成 / 有意简化 / 未实现                                             |

---

## 已知状态

| 项                 | 状态                                                                                                             |
| :----------------- | :--------------------------------------------------------------------------------------------------------------- |
| 前端必须通过的检查 | `pnpm check` / `test:unit` / `build` **全绿**                                                                    |
| 后端必须通过的检查 | 23/23 模块编译通过，85 个用例全绿                                                                                |
| TypeScript         | 已换 `typescript-native-bridge`；`pnpm type-check` 会报 67 个官方 TS 不报的诊断（**CI 不受影响**，详见对应文档） |
| i18n               | 基础设施 + 外壳 + 搜索已国际化；业务页面文案待逐页迁移                                                           |
| 支付 / 短信        | 代码链路完整，**缺第三方凭证**（支付宝 `appId`、阿里云短信 AccessKey）                                           |
| 管理端             | 不在本仓库范围（本项目是学生端）                                                                                 |

---

## 许可

本项目采用 [MIT License](LICENSE) 开源。

Copyright (c) 2026 TJ Project contributors

本项目最初用于学习与技术研究，部分业务场景复刻自黑马程序员「天机学堂」课程项目；第三方依赖、课程素材与商标仍归各自权利人所有。

## 安全

漏洞报告方式与支持版本见 [SECURITY.md](SECURITY.md)。
