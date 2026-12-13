# 测试

```bash
pnpm test:unit -- --run # CI 里用的形式：不依赖 vitest 自动判断，确保不进 watch 模式
pnpm test:e2e           # Playwright：本机已装浏览器时跑全部 project（chromium/firefox/webkit）
pnpm test:e2e e2e/smoke.spec.ts --project=chromium  # 只跑冒烟，CI 用的就是这条
```

E2E **不依赖真实后端**：`e2e/smoke.spec.ts`、`assistant.spec.ts`、`portal-enhancements.spec.ts`
都用 Playwright 的 `page.route` 拦截接口、返回固定数据，页面、静态资源与 HMR 仍然走本地 dev server。
只有 `vue.spec.ts` 需要真实数据（它只断言站点能起来、路由能解析），其余用例在断网环境也能跑。

CI 的 `e2e` job 在 push / pull_request 时都会跑（`--project=chromium`，`workers=1`），
不再需要手动触发。本地第一次跑之前装一次浏览器：

```bash
pnpm exec playwright install chromium
```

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
| `session-sync.spec.ts` | 多标签页会话同步：BroadcastChannel 主通道、storage 降级、脏数据/旧版本忽略、dispose 清理      |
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

| 文件                          | 用例数 | 覆盖什么                                                                   |
| :---------------------------- | :----- | :------------------------------------------------------------------------- |
| `vue.spec.ts`                 | 2      | 站点能起来、路由能解析（唯一需要真实数据的用例）                           |
| `smoke.spec.ts`               | 5      | 登录、搜索、课程详情加购/立即购买、AI 助手入口与流式回复、多标签页会话同步 |
| `assistant.spec.ts`           | 3      | 学习助手回复/课程/订单确认入口、未启用态、访客登录回跳                     |
| `portal-enhancements.spec.ts` | 12     | 无限加载、分页失败重试、轮播、骨架屏、响应式、GSAP 资源清理                |

### 接口全部 mock，不依赖后端

冒烟与增强用例统一用 `page.route('**/*')`：页面、静态资源、HMR 走本地 dev server，
命中 `/auth`、`/course`、`/search`、`/trade`、`/learning`、`/user`、`/aigc` 等 API 前缀的请求
直接 `fulfill` 固定数据（含 CORS 头），不访问真实网关。好处是：

- CI / 断网都能跑，不会因为 Nacos、支付、AI 初始化链路没起来而假红；
- 加购、下单只验证**入口和请求参数**，不进入真实支付；
- 登录态用 `sessionStorage.token` 注入，不需要真的走短信/账号校验。

`vue.spec.ts` 是例外：它不需要业务数据，但会真的打开首页，因此 dev server 必须能起。

### 常用命令

```bash
pnpm exec playwright install chromium   # 首次运行装浏览器
pnpm test:e2e                            # 全部文件、全部 project（需装全三个浏览器）
pnpm test:e2e --project=chromium         # 只跑 chromium（CI 用的就是这条）
pnpm test:e2e e2e/smoke.spec.ts --project=chromium  # 只跑冒烟
pnpm test:e2e --list                     # 列出用例，不执行
```

CI 的 `e2e` job 在 push / pull_request 时自动运行（chromium、`workers=1`、失败重试 2 次），
失败时上传 `playwright-report`。本地调试想看有头浏览器，把 `--headed` 加在命令后面即可。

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
