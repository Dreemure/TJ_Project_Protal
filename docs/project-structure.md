# 项目结构

> 目的：**知道东西该放哪，以及为什么**。规则本身在
> [`development-conventions.md`](development-conventions.md) §2，
> 这里逐层展开，并说明几个"看着可以合并、实际不能合并"的目录。

---

## 1. 总览

```txt
TJ_Project_Protal/
├── src/
│   ├── api/              # 接口层：按后端微服务拆分，全量 TS 类型
│   ├── assets/           # 静态资源：图片、scss、iconfont
│   ├── components/       # 跨页面公共组件（Header / Footer / ClassCards …）
│   ├── composables/      # 可复用的组合式函数（usePageSeo）
│   ├── config/           # 站点级配置（seo / proxy / global / style）
│   ├── layouts/          # 全局布局（Header + router-view + Footer）
│   ├── locales/          # 多语言（messages 契约 / zh-CN / en-US / index）
│   ├── pages/            # 页面（文件式路由，pages/** 决定路由表）
│   ├── router/           # 路由组装（build-routes.ts 纯函数 + 守卫）
│   ├── stores/           # Pinia 状态
│   ├── utils/            # 无状态工具（request / tool / sha3Helper …）
│   ├── __tests__/        # 单元测试
│   ├── App.vue
│   └── main.ts           # 应用入口：安装插件 + 注册语言副作用
├── docs/                 # 文档（索引见 docs/README.md）
├── scripts/              # 构建期插件（vite-plugin-seo-files.ts）
├── e2e/                  # Playwright 端到端测试
├── public/               # 原样拷贝到 dist 根目录的静态文件
├── .github/              # CI 工作流 + 共用 setup Action + dependabot
├── index.html            # SPA 入口（含静态 SEO 兜底）
├── vite.config.ts        # Vite+ 配置：插件、别名、fmt / lint / staged 规则
├── uno.config.ts         # UnoCSS：色板映射、断点、shortcuts
└── playwright.config.ts  # e2e 配置（本地 dev:5173 / CI preview:4173）
```

当前规模：**89 个 `.vue`**，其中 `src/pages/**` 下 **27 个路由页面**，单测 8 个文件。

---

## 2. 逐个目录

### `src/api/` —— 按微服务拆，不按页面拆

| 文件                                                       | 对应后端服务                                                                       |
| :--------------------------------------------------------- | :--------------------------------------------------------------------------------- |
| `class.ts`                                                 | 课程 / 搜索 / 学习 / 促销 / 考试 / 积分（门户主流程，最大的一个）                  |
| `classDetails.ts` / `subject.ts`                           | 课程详情、题目与考试                                                               |
| `order.ts` / `user.ts`                                     | 交易、用户与登录                                                                   |
| `collect.ts` / `notes.ts` / `evaluation.ts` / `message.ts` | 收藏、笔记、评价、消息                                                             |
| `prefix.ts`                                                | 各服务的路径前缀常量（`COURSE_API_PREFIX` 等）                                     |
| `types.ts`                                                 | 通用类型：`Id` / `PageQuery` / `PageDTO` / `ApiResponse` / `unwrapData` / `sameId` |

**为什么不按页面拆**：一个页面经常同时用三四个服务的接口（首页就要课程 + 搜索 + 学习），
按页面拆会产生大量"同名函数各写一份"。

### `src/pages/` —— 文件式路由

目录结构直接决定路由（`unplugin-vue-router`）：

- `pages/main/index.vue` → `/main`
- `pages/main/coupon.vue` → `/main/coupon`
- `pages/classDetails/index.vue` → `/classDetails`

页面级私有资源放在页面目录内，**不会被当成路由**：

```txt
pages/classSearch/
├── index.vue           # 路由页面
├── index.scss          # 页面样式
├── components/         # 页面级组件（SearchKey / SortBar）
└── types/              # 页面级类型
```

⚠️ `vite.config.ts` 里给 `VueRouter()` 配了 `exclude: ['**/components/**']`。
**不加这条排除**，`unplugin-vue-router` 会把页面级组件也生成成路由
（例如 `/personal/components/BreadCrumb`），污染路由表与 `typed-router.d.ts`。

### `src/components/` vs `src/pages/<页面>/components/`

判断标准只有一个：**有没有第二个页面用它**。

- 只有一个页面用 → 放页面目录里（如 `SearchKey.vue` 只服务搜索页）。
- 两个及以上页面用 → 提到 `src/components/`（如 `ClassCards.vue`）。

提前"为了复用"提到全局，结果是全局目录里堆一堆只有一个调用方的组件，反而更难找。

### `src/config/` vs `src/utils/` vs `src/composables/`

这三个目录最容易放错，区分标准是**依赖什么**：

| 目录           | 特征                                         | 例子                                                               |
| :------------- | :------------------------------------------- | :----------------------------------------------------------------- |
| `config/`      | 纯数据 / 纯函数，无状态，不依赖 Vue 生命周期 | `seo.ts`（站点信息）、`proxy.ts`（各环境接口地址）                 |
| `utils/`       | 无状态函数，可以在任何地方调用               | `tool.ts`（金额 / 时间格式化）、`request.ts`（axios 实例与拦截器） |
| `composables/` | **依赖 Vue 响应式或组件生命周期**            | `usePageSeo.ts`（内部用 `useHead` / `computed`）                   |

`request.ts` 放在 `utils/` 而不是 `api/`：它是 axios 实例与拦截器（基础设施），
`api/*.ts` 才是业务接口。

### `src/locales/` —— 一个契约 + 多份语言包

| 文件          | 职责                                                       |
| :------------ | :--------------------------------------------------------- |
| `messages.ts` | **结构契约**（`MessageSchema`）。唯一事实来源，先改这里    |
| `zh-CN.ts`    | 基准语言（同步打包）                                       |
| `en-US.ts`    | 英文（动态 `import()`，不进首屏）                          |
| `index.ts`    | i18n 实例、`setLocale`、语言变化回调、类型安全的 `useI18n` |

漏翻一个键是**编译错误**，不是运行时才发现。细节见 [`i18n.md`](i18n.md)。

### `src/router/`

- `build-routes.ts`：**纯函数**，把 `unplugin-vue-router` 生成的记录整理成 router 用的路由数组。
  保持纯函数是为了能在单测里直接断言（见 `src/__tests__/routing.spec.ts`）。
- 路由守卫在 `src/permission.ts`（在 `main.ts` 里 import），
  负责顶部进度条与"已登录访问登录页"的退出逻辑。

### `scripts/` —— 构建期，不进运行时包

- `vite-plugin-seo-files.ts`：构建时产出 `dist/robots.txt` 与 `dist/sitemap.xml`，
  并在 dev / preview 下用中间件直接提供（不必先构建）。

> 这里原先还有一个 `gen-seo-assets.py`（Pillow 离线生成 `public/og-default.jpg`
> 与 `public/logo.png`）。**已删除** —— 它写死了 Windows 字体路径，只在单一平台可用，
> 而两张产物本身已稳定并提交在 `public/`。需要重做时的尺寸、品牌色与文案记在
> [`seo.md`](seo.md) 第 5.1 节。

---

## 3. 根目录那几个配置文件

| 文件                   | 作用                                                                      | 改它的时机                                                         |
| :--------------------- | :------------------------------------------------------------------------ | :----------------------------------------------------------------- |
| `vite.config.ts`       | Vite+ 配置：插件、`@` 别名、`fmt` / `lint` / `staged` 规则                | 加构建插件、改 Lint 规则、改格式化忽略项                           |
| `uno.config.ts`        | 色板映射、断点、shortcuts、preflights                                     | 加语义色、加断点、加品牌 shortcut                                  |
| `postcss.config.ts`    | `postcss-pxtorem`（`rootValue: 16`）等                                    | 基本不用改                                                         |
| `playwright.config.ts` | e2e：webServer、baseURL、projects                                         | 加浏览器 project（记得同步 CI 的 install 参数）                    |
| `tsconfig*.json`       | 三个工程：`app` / `node` / `vitest`                                       | 改类型检查范围                                                     |
| `pnpm-workspace.yaml`  | **不是** monorepo：这里放 pnpm 的 `overrides` / `catalog` / `allowBuilds` | 换 TypeScript 内核（见 `typescript-native-bridge.md`）、加依赖覆盖 |

> ⚠️ `pnpm-workspace.yaml` 存在**不代表这是 monorepo**：pnpm 10+ 把
> `overrides` / `catalog` 这类配置从 `.npmrc` 迁到了这个文件，单包项目也一样需要它。

---

## 4. 自动生成、但要提交的文件

| 文件                | 谁生成                                         | 为什么要提交                                                   |
| :------------------ | :--------------------------------------------- | :------------------------------------------------------------- |
| `typed-router.d.ts` | `unplugin-vue-router`（每次 dev / build 重写） | `vue-tsc` 的类型检查依赖它，不提交则 CI 的类型检查会缺路由类型 |
| `components.d.ts`   | `unplugin-vue-components`                      | 同上                                                           |
| `auto-imports.d.ts` | `unplugin-auto-import`                         | 同上（本项目**没有**启用 auto-import 运行，但类型文件仍在）    |

这三个文件都**不参与格式化**（生成器会写 `// oxfmt-ignore` /
`// prettier-ignore`，`vite.config.ts` 的 `fmt.ignorePatterns` 里也再排除一次）。
原因：`quality` job 在 `build` **之前**跑，如果生成文件的排版不受控，
"跑过一次构建"就会让它变成"不合格式"，CI 从此永远是红的。
