# 测试

```bash
pnpm test:unit          # Vitest（vp test）—— 34 个用例 / 8 个文件
pnpm test:unit -- --run # CI 里用的形式：不依赖 vitest 自动判断，确保不进 watch 模式
pnpm test:e2e           # Playwright 端到端冒烟
```

当前 CI 暂停自动运行 E2E。端到端用例需要已经部署的 API、Nacos 和 AI 页面初始化链路，当前仓库没有可访问的联调环境。测试文件和本地命令仍然保留，部署环境可用后再恢复 `.github/workflows/ci.yaml` 中的 `e2e` job。

---

## 1. 单元测试（`src/__tests__/`）

| 文件                   | 覆盖什么                                                                                      |
| :--------------------- | :-------------------------------------------------------------------------------------------- |
| `routing.spec.ts`      | 路由组装：`/` 只在一条记录上、重定向到 `/main`、兜底 404 没吃掉文件式路由                     |
| `pageSeo.spec.ts`      | 真实页面组件的 canonical / robots / JSON-LD 是否正确（含"受保护页面不输出非法 googlebot 值"） |
| `usePageSeo.spec.ts`   | `usePageSeo` 本身的行为（索引策略映射、空值不渲染标签）                                       |
| `seoFiles.spec.ts`     | 构建期 `robots.txt` / `sitemap.xml` 的生成逻辑                                                |
| `unoClasses.spec.ts`   | **UnoCSS 类名有效性**（见 §2）                                                                |
| `layouts.spec.ts`      | 全局布局渲染出 Header 与 Footer                                                               |
| `vueHooksPlus.spec.ts` | `useRequest` / `useBoolean` 等在本项目里的约定用法                                            |
| `App.spec.ts`          | 应用外壳                                                                                      |

### 测试环境垫片

`vitest.config.ts` 里配了 `setupFiles: ['./src/__tests__/setup.ts']`，
补齐 jsdom 缺失的 `window.matchMedia` —— **PrimeVue 的组件挂载时会调用它**，
不补的话任何渲染 PrimeVue 组件的用例都会直接抛错。

---

## 2. `unoClasses.spec.ts` 为什么值得存在

**问题**：UnoCSS 对**无法识别**的类名不报错，只是「不生成任何 CSS」。
所以 `ft-24px`（少个短横线 / 用了没定义的 shortcut）这类笔误，表现是"样式莫名不生效"，
review 时几乎不可能发现。

**做法**：把 `src/**/*.vue` 里所有**静态** `class="..."` 抽出来，
展开 `max-md:(a b)` 这种变体分组，逐个 token 让 UnoCSS 生成 CSS；
生成不出来（且不是项目里真实定义过的 CSS 类）就失败，并给出 `文件:行号 → 类名`。

两个细节：

1. **有自检用例**：先断言"有效类名能生成 CSS、无效类名生成不出来"。
   否则一旦 `uno.config.ts` 配了 `safelist`，任何 token 都会带上 safelist 的 CSS，
   主用例就会**假通过**。
2. **只查静态 `class`**：`:class="..."` 里的动态表达式无法静态分析，跳过；
   PrimeIcons（`pi-*`）与项目自定义 CSS 类（`container` / `iconfont` / 组件 `<style>` 里的语义类）在白名单里。

> ⚠️ 因此**不要给 `uno.config.ts` 加 `safelist`** —— 那会让这套校验失效。
> 理由也写在 `uno.config.ts` 文件末尾的注释里。

---

## 3. 端到端测试（`e2e/`）

只有 `vue.spec.ts`，两条用例：

1. 首页能打开并渲染出应用外壳（`#app` 可见 + 标题包含「天机学堂」）；
2. 未知路径落到 404 页而不是白屏。

### 为什么只断言"站点活着"

**e2e 跑在 CI 里，没有后端、没有 Nacos。** 任何"列表里有 N 条数据"的断言都会假红。
真正该由 e2e 守住的是构建产物这一层：**产物能起来、路由能解析、SEO 标题能写上**。
业务数据的正确性交给单测与联调。

> 这段边界是踩出来的：这段测试原本是 `create-vue` 脚手架自带的
> 「断言 `h1` 的文字是 `You did it!`」—— 那个欢迎页本项目根本没有，
> **只要跑就一定失败**，所以之前 CI 一直没敢接 e2e。

### 运行环境由 `CI` 环境变量切换

`playwright.config.ts` 读 `process.env.CI`：

|                       | 本地（无 `CI`）         | CI（`CI=true`）         |
| :-------------------- | :---------------------- | :---------------------- |
| baseURL               | `http://localhost:5173` | `http://localhost:4173` |
| webServer 命令        | `pnpm run dev`          | `pnpm run preview`      |
| headless              | 否                      | 是                      |
| retries / workers     | `0` / 默认              | `2` / `1`               |
| `reuseExistingServer` | 是                      | 否                      |

所以 **CI 下跑 e2e 前必须先 `pnpm run build-only`** —— preview 服务的是 `dist/`。

webServer 用的是 `pnpm run` 而不是 `npm run`：本仓库只维护 pnpm 的 lock 文件。

---

## 4. 加测试时的约定

- 单测放 `src/__tests__/*.spec.ts`，命名 `<被测对象>.spec.ts`（`pageSeo.spec.ts`）。
- **不要写依赖真实网络 / 后端的用例**：需要中间件的集成测试不属于这一层。
- 渲染 PrimeVue 组件的用例依赖 `setup.ts` 的垫片，不要绕过它。
- 断言要给出**能定位问题**的信息：`unoClasses.spec.ts` 把全部无效类名拼成字符串再
  `expect(...).toBe('')`，失败时 diff 里能一次看到完整清单
  （也顺带避开了 lint 规则 `vitest/no-conditional-expect` 不允许条件式断言的问题）。
