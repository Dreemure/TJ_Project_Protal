# 持续集成（CI）

> 工作流：[`.github/workflows/ci.yaml`](../.github/workflows/ci.yaml)
> 共用准备步骤（复合 Action）：[`.github/actions/setup/action.yml`](../.github/actions/setup/action.yml)
> 依赖自动更新：[`.github/dependabot.yml`](../.github/dependabot.yml)

---

## 1. 触发与全局设置

**触发**：`push` 到 `main` / `master`、所有 `pull_request`、手动 `workflow_dispatch`。

| 配置               | 值                                                                | 为什么                                                                                   |
| :----------------- | :---------------------------------------------------------------- | :--------------------------------------------------------------------------------------- |
| `permissions`      | `contents: read`                                                  | 最小权限。CI 只读代码，多余权限是纯风险面                                                |
| `concurrency`      | `${{ github.workflow }}-${{ github.ref }}` + `cancel-in-progress` | 连续推送时取消上一次未完成的运行                                                         |
| `env.NODE_VERSION` | `24`                                                              | 与 `package.json` 的 `engines`（`^22.18.0` 或 `>=24.12.0`，即 Node 22.18+ / 24.12+）对齐 |
| `env.PNPM_VERSION` | `12.10.1`                                                         | 与 `package.json` 的 `devEngines.packageManager` 对齐                                    |

> ⚠️ **这两个 env 是版本号的唯一来源**，各 job 调复合 Action 时显式传进去
> （`with: node-version: ${{ env.NODE_VERSION }}`）。
> 以前 action 里另有一份硬编码默认值，两份值不同步时 CI 会**静默按 action 那份跑** ——
> 这正是下面 §5.1 那次事故的成因。

---

## 2. 六个 job

| Job       | 名称         | 做什么                                                                   | 超时   |
| :-------- | :----------- | :----------------------------------------------------------------------- | :----- |
| `quality` | 代码质量     | `pnpm run check`（= `vp check`：格式 + Lint + 类型检查）                 | 10 min |
| `test`    | 单元测试     | `pnpm run test:unit --run`                                               | 15 min |
| `build`   | 生产构建     | `build-only` + **产物校验** + 上传 artifact                              | 15 min |
| `e2e`     | 端到端测试   | 安装 chromium → 构建 → 冒烟（`smoke.spec.ts` + `vue.spec.ts`）→ 上传报告 | 20 min |
| `audit`   | 依赖安全审计 | `pnpm audit --audit-level=high`，**不阻断合并**                          | 10 min |
| `ci-ok`   | **汇总检查** | `needs: [quality, test, build, e2e]` + `if: always()`，汇总结果          | 5 min  |

---

## 3. 几个刻意的设计

1. **setup 抽成复合 Action**：三个 job 原本各自复制同一套「装 pnpm → 装 Node → 装依赖」，
   改一处要改三处，漏一处就是"本地绿、CI 红"。
   ⚠️ 复合 Action 在**当前仓库**里，所以调用方必须先 `actions/checkout`。

2. **`ci-ok` 汇总检查**：分支保护只需要勾**这一个** check，将来加减 job 不用回头改仓库设置。
   用 `if: always()` + 检查 `needs.*.result`，保证"上游被取消"也能正确判定为不通过。

3. **`audit` 不阻断**：`pnpm audit` 会因为上游刚爆出的漏洞而红，那种红与本次改动无关，
   阻断合并只会逼人"习惯性重跑"。它独立成 job 且**不在 `ci-ok` 的 `needs` 里**。

4. **`persist-credentials: false`**：本工作流不推送任何东西，不把 token 留在 `.git/config`。

5. **e2e 只跑 chromium、只跑冒烟**：`playwright.config.ts` 里的 firefox / webkit 是脚手架留下的 project，
   而冒烟用例的接口全部 `page.route` mock（见 [`testing.md`](testing.md)），跨内核不会给出额外信息，
   却要多下约 200MB。**install 与 `--project` 必须成对**：
   只装 chromium 却跑全部 project，会报 `Executable doesn't exist`（看着像测试失败，其实是浏览器没装）。
   CI 只跑 `smoke.spec.ts` + `vue.spec.ts`：`portal-enhancements` 的 GSAP 清理用例本机可复现超时，
   属于既有问题，放进必过门禁会让每次 CI 都红；全量用例仍可用 `pnpm test:e2e` 本地跑。

6. **`--frozen-lockfile`**：lock 与 `package.json` 不一致时**直接失败**，
   而不是悄悄改 lock 后跑出一个"本地不会出现"的依赖树。

7. **锁文件失败要给得出人话**：`pnpm install --frozen-lockfile` 失败时，
   setup Action 会补一条 `::error::` 说明"改了依赖但没提交新的 lock 文件"。
   原样让 `ERR_PNPM_OUTDATED_LOCKFILE` 抛出去的话，日志是一屏调用栈，
   不看 pnpm 源码根本不知道要干什么。

---

## 4. 需要在仓库里配置

1. **`VITE_SITE_URL`**：`Settings → Secrets and variables → Actions → Variables`
   （未配置时构建仍成功，只是不生成 `sitemap.xml`，见 [`seo.md`](seo.md)）。
2. **分支保护**：`Settings → Branches`，必需检查设为 **`CI 全部通过`**（= `ci-ok`）。

> ℹ️ **不需要**配置 `paths` 过滤：`tj-protal/` 与 `TJ_Project_Api/` 都不在本仓库的版本控制里
> （`git ls-files` 里没有它们），PR 不可能只改到它们。
> 这也顺带避免了「PR 只改文档 → CI 被 skip → 必需检查一直 pending → 无法合并」这个经典陷阱。

---

## 5. 排查手册

### 5.1 所有 job 一起在 setup 阶段红掉，日志只有一句「No pnpm version is specified」

**根因**：`pnpm/action-setup` 版本太旧。
旧版会去 `package.json` 找 `packageManager` 字段，而本仓库用的是 pnpm 的新字段
**`devEngines.packageManager`** —— 找不到就 `setFailed`，于是所有依赖 setup 的 job 一起挂，
看起来像"什么都没干就红了"。

**修复**：用 `pnpm/action-setup@v6`（Vite+ 官方文档给的写法也是 v6，
见 `node_modules/vite-plus/docs/guide/ci.md`）。本仓库已升级。

### 5.2 `ERR_PNPM_OUTDATED_LOCKFILE`

改了 `package.json` 的依赖但没提交新的 `pnpm-lock.yaml`。
本地跑一次 `pnpm install`，把 `pnpm-lock.yaml` 一起提交。

### 5.3 e2e 报 `Executable doesn't exist ... /firefox-...` 或 `/webkit-...`

浏览器没装（不是测试挂了）。见 §3 第 5 条：
`playwright install` 的参数必须与 `test:e2e` 的 `--project` 一致。

**但先确认参数真的传进去了** —— 这里还有一个更隐蔽的坑（本项目踩过）：

```bash
pnpm run test:e2e -- --project=chromium   # ✗ pnpm 12 会把 `--` 原样转发
#   → 实际执行：playwright test -- --project=chromium
#   → Playwright 把 `--` 当分隔符，**忽略后面的 --project**，仍然跑全部三个 project
#   → firefox / webkit 浏览器没装 → 6 条用例全红，报「Executable doesn't exist」

pnpm run test:e2e --project=chromium      # ✓ 参数跟在脚本名后面（不带 `--`）
```

判断方法：看日志里回显的命令行。`$ playwright test -- --project=chromium` 里的那个 `--`
就是问题所在。

> `npm run` 会吞掉这个 `--`，`pnpm` 不会 —— 这两者的差异是很多"本地好好的、CI 红"的来源。
> 本项目另一处 `pnpm run test:unit -- --run` 是**可以**的：`vp test` 容忍这个字面量 `--`。

### 5.4 `quality` 红，但本地 `pnpm check` 是绿的

按可能性从高到低：

1. **本地有未提交的修改**。CI 检查的是**提交后的内容**，
   本地 `vp check` 检查的是工作区 —— 先 `git status` 确认。
2. **本地跑过 `pnpm check:fix` 但没提交**。同理。
3. **自动生成的文件被构建重写**：`typed-router.d.ts` 每次 `dev` / `build` 都会重写，
   而 `quality` 在 `build` **之前**跑。本仓库已在 `vite.config.ts` 的 `fmt.ignorePatterns`
   里排除它（生成器自己也会写 `// oxfmt-ignore`），所以正常情况下不会出现；
   若仍复现，先确认那份文件是不是被人为格式化过。

### 5.5 e2e 红，但报的是标题/内容不对（不是浏览器问题）

先确认**生产构建下应用有没有挂载**。本仓库踩过一次：

`src/config/proxy.ts` 里只有 `product` 键，而 Vite 默认构建模式的 `MODE` 是 `production`，
于是 `proxy['production']` 是 `undefined`，`src/utils/request.ts` 在**模块求值阶段**就抛
`Cannot read properties of undefined (reading 'host')` —— 整个应用白屏，
`usePageSeo` 从未执行，`<title>` 停在 `index.html` 的静态兜底。

表现很有迷惑性：**`pnpm dev` 一切正常，只有 `build` + `preview` 白屏**，
而且 e2e 报的是「404 页标题不含『页面不存在』」，看起来像路由坏了。

```bash
# 复现与确认：构建后看控制台有没有 pageerror
pnpm build-only && pnpm preview     # 打开 http://localhost:4173
```

现在取值统一走 `getApiHost()` / `getProxyEnv()`（找不到键会回退 + 警告，不会崩），
但新增环境时仍要确认 `MODE` 的取值集合。

### 5.6 只想快速复现 CI 做了什么

```bash
pnpm install --frozen-lockfile     # 与 CI 的 setup 等价
pnpm run check                     # quality
pnpm run test:unit --run           # test
pnpm run build-only                # build
CI=true pnpm run test:e2e --project=chromium   # e2e（含 CI 的三处行为切换）
```

> `CI=true` 会切换 `playwright.config.ts` 的三处行为：
> baseURL 变成 `http://localhost:4173`（preview 而非 dev）、
> webServer 变成 `pnpm run preview`、headless 打开。
> 所以本地复现 e2e 前**必须先 `pnpm run build-only`**，否则 preview 没有产物可服务。
>
> 只装了 chromium 时**务必带 `--project=chromium`**，否则 firefox / webkit 会一起跑并报
> 「Executable doesn't exist」（见 §5.3）。想跑全矩阵先 `pnpm exec playwright install`。
