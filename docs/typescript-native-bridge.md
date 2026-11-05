# TypeScript Native Bridge（TNB）迁移说明

> 本文记录：把项目里的 `typescript` 换成 [`typescript-native-bridge`](https://github.com/johnsoncodehk/typescript-native-bridge) 的**做法、验证结果、以及一个必须先看的重要发现**。
> 若只想快速回滚：见文末「回滚」。

---

## 1. TNB 是什么

**一句话**：`typescript` 的 drop-in 替身 —— 对外保持**经典 `typescript` 包的全部 API**，
内部把类型检查器换成 **tsgo**（Microsoft 用 Go 重写的 TypeScript 7 内核）。

它解决的痛点是：`typescript@7`（tsgo）虽然快，但**接不进现有工具链** ——

| 工具                                          | 为什么不能直接用 tsgo                       |
| --------------------------------------------- | ------------------------------------------- |
| `vue-tsc` / `svelte-check` / `astro-check`    | 基于**经典**的 `createProgram` / Volar 钩子 |
| ESLint（typescript-eslint）                   | 依赖经典 API 的 `getTypeChecker()`          |
| 编辑器（tsserver + `@vue/typescript-plugin`） | tsgo 的 LSP 不支持插件模型                  |

TNB 把 v7 引擎塞在经典包壳里，于是**一次替换，全部受益**。

---

## 2. 怎么装的（本项目的实际做法）

本项目用 pnpm，所以在 **workspace 根**的 `pnpm-workspace.yaml` 里做（不是 `package.json`）：

```yaml
overrides:
  'typescript': 'npm:typescript-native-bridge@6.0.3-bridge.18.tsgo.7.0.2'

catalog:
  typescript: npm:typescript-native-bridge@6.0.3-bridge.18.tsgo.7.0.2
```

两个要点：

1. **必须用 `overrides`，不能只改 `devDependencies`**：`vue-tsc` / `typescript-eslint`
   都是**间接**依赖 `typescript`，只改自己那一行，它们仍然解析到官方包。
2. **必须写精确版本**：版本号里带 prerelease（`-bridge.18.tsgo.7.0.2`），
   **不吃 caret 范围**，写 `^6.0.3` 会匹配不到。
3. **`catalog` 要同步改**：有包用 `typescript: 'catalog:'` 引用时，只改 `overrides`
   会让那些包仍然拿到官方 typescript（TNB 官方文档明确列了这个坑）。

装完执行：

```bash
pnpm install
```

---

## 3. 怎么确认它生效了

三步，缺一不可：

```bash
# ① 解析路径必须指向 typescript-native-bridge，而不是 node_modules/typescript
node -e "console.log(require.resolve('typescript'))"
# → .../typescript-native-bridge@6.0.3-bridge.18.tsgo.7.0.2/node_modules/typescript-native-bridge/lib/typescript.js

# ② 首次类型检查时，stderr 会打印一行暗色横幅
pnpm run type-check
# → ▎ TNB ACTIVE — `typescript` is the tsgo-backed fork

# ③ vue-tsc 版本号
pnpm exec vue-tsc --version    # → Version 6.0.3
```

**没有横幅 = 仍然是官方 typescript 在跑。**

编辑器（VS Code / Cursor）不会自动跟随，需要一次性设置（本项目已提交 `.vscode/settings.json`）：

```jsonc
{
  "js/ts.tsdk.path": "node_modules/typescript/lib",
  "js/ts.tsdk.promptToUseWorkspaceVersion": true,
}
```

然后再执行一次 **TypeScript: Select TypeScript Version → Use Workspace Version**。

---

## 4. ⚠️ 重要发现：TNB 报出 67 个官方 TypeScript 不报的诊断

这是接入过程中**必须知道**的一件事。

### 4.1 现象

同一条命令（`pnpm exec vue-tsc --noEmit -p tsconfig.app.json`），只换检查器：

| 检查器                | 诊断数 |
| --------------------- | ------ |
| 官方 TypeScript 6.0.3 | **2**  |
| TNB（tsgo 7.0.2）     | **67** |

而且报的**不是同一批**错误 —— 是 two-way divergence，不是"tsgo 更严格"。
67 个**全部落在 `.vue` 文件**里（`.ts` 文件 0 个）。

### 4.2 根因（已用最小复现证明）

真实写法长这样：

```ts
const {
  data: chapterList,
  mutate: resetChapters, // ← 从这次解构拿到 mutate
} = useRequest(() => getClassCourses(courseId.value), {
  formatResult: unwrapData,
  onError: () => resetChapters(() => undefined), // ← 又在 options 里用它
})
```

**`options` 里引用了同一次解构出来的 `mutate`**，形成循环类型依赖：

```
options → onError → resetChapters → useRequest 的返回类型 → options
```

- **官方 TS**：检测到循环后放弃推断 `formatResult` 的泛型，回退到声明返回类型 → 能跑。
- **tsgo 7.0.2**：同一个循环让 `data` 退化成 `{}` → 后面 `.map` / `.list` 全线报错。

10 行最小复现（**TNB 报错、官方 TS 干净**）：

```vue
<script setup lang="ts">
import { computed } from 'vue'
import { useRequest } from 'vue-hooks-plus'
import { unwrapData } from '@/api/types'

const fetchRows = () => Promise.resolve({ code: 200, data: [] as { id: number; name: string }[] })

const { data: rows, mutate: reset } = useRequest(() => fetchRows(), {
  formatResult: unwrapData,
  onError: () => reset(() => undefined), // ← 自引用
})
const names = computed(() => (rows.value ?? []).map((it) => it.name)) // ← 这里炸
</script>
```

**这不是 TNB 的 bug，而是代码里的真实坏味道**：运行时没事（闭包晚于解构执行），
但类型层面是循环依赖。官方 TS 只是"容忍"了它。

### 4.3 影响范围

- **CI 不受影响**：CI 的 `quality` 跑的是 `pnpm run check`（= `vp check`），
  它用自己的检查器，**不走 `vue-tsc`**；`build` 跑 `build-only`，不做类型检查。
- **受影响的是**：手动执行 `pnpm run type-check`（以及 `pnpm run build`，
  它用 `run-p type-check build-only` 并行跑类型检查）。

### 4.4 修复方案（已验证可行）

把 `formatResult` 的泛型**显式实例化**，打断循环推断：

```ts
// 改前
formatResult: unwrapData,
// 改后（T 取该接口返回的数据类型）
formatResult: unwrapData<CategoryNode[]>,
```

已用最小复现验证：**这一处改动能同时让 TNB 与官方 TS 都干净**。

> 试过但**无效**的方案（记录下来，避免重复踩）：
>
> - `formatResult: (r) => unwrapData(r)`（内联箭头）→ 仍然报错；
> - `useRequest<Row[]>(...)`（给 hook 传泛型）→ `TS2769: No overload matches this call`；
> - 给 `onError` 加 `void` 运算符、把回调抽成具名函数 → 仍是循环。

**已全部修完**：原「待处理站点」15 处 + 首次扫描漏掉的 5 处（`myCollect` / `myCoupon` /
`myExam` / `myExamDetails` / `myOrder` / `myMessage` 的列表请求）都已修复，
`pnpm exec vue-tsc --noEmit -p tsconfig.app.json` 现在 **0 error**。

两类站点的实际修法：

| 站点形态                                                     | 修法                                                      |
| ------------------------------------------------------------ | --------------------------------------------------------- |
| `formatResult: unwrapData,`（直接写函数引用）                | **A**：`formatResult: unwrapData<该接口的数据类型>,`      |
| `formatResult` 是内联箭头 / 参数类型不是 `unwrapData` 的入参 | **B**：前置 `let` 声明 + 给 `formatResult` 入参标显式类型 |

修法 B 的完整形态（`mutate` 不能重命名成别的、必须先声明再用）：

```ts
// 原来：
const { data, mutate: mutateX } = useRequest(fetcher, {
  formatResult: (res): Foo | null => { ... },
  onError: () => mutateX(null),
})

// 改成：
let mutateX: (data?: null) => void = () => {} // ← 参数类型必须与下面传的实参一致
const { data, mutate: __mutateX } = useRequest(fetcher, {
  // 内联箭头必须给入参标上真实响应类型，否则 tsgo 会把 res 推成泛型 SR
  formatResult: (res: ApiResponse<FooRaw>): Foo | null => { ... },
  onError: () => mutateX(null),
})
mutateX = __mutateX // 打断 options → onError → mutate → 返回类型的循环
```

> ⚠️ 两个易错点（都实测过）：
>
> 1. `let` 的**参数类型必须正好是实际传入的实参类型**（传 `() => undefined` 就写
>    `(data?: () => undefined) => void`，传 `null` 就写 `(data?: null) => void`）。
>    写 `unknown` 会导致赋值那行报 TS2322（`unknown` 太宽）。
> 2. 内联箭头只加 `onError` 前置声明还不够：`formatResult: (res) => unwrapData(res)`
>    里的 `res` 会退化成泛型 `SR`，报 `Argument of type 'SR' is not assignable to
parameter of type 'ApiResponse<TData> | null | undefined'` —— 必须标注入参类型。

定位方法：找 `mutate: X` 且 `X` 在同一次 `useRequest` 的 options 里被调用。

---

## 5. 平台与 CI 注意事项

| 项                | 说明                                                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Windows x64       | ✅ 支持（本机已验证）                                                                                                                      |
| Linux x64         | ✅ 支持，但要求 **glibc ≥ 2.35** —— GitHub `ubuntu-latest`（24.04）满足                                                                    |
| **Alpine / musl** | ❌ **不支持**（Go 的 `-buildmode=c-shared` 在 musl 上加载即崩）。若 CI 用 Alpine 镜像，把类型检查步骤放到 glibc 基础镜像（如 `node:24`）里 |
| 二进制分发        | 按平台走 optional dependency，`pnpm install` 只拉当前平台那份                                                                              |
| CI 缓存           | 升级 TNB 版本后如遇 `bridge.node was built for ... this bundle is ...`，清一次 pnpm store 缓存                                             |

---

## 6. 行为差异（不是 bug，是 tsgo 的口径）

TNB 的检查行为是 **tsgo 7.0.2 的**，不是官方 6.0.3 的。官方 README 列出了它对 tsgo 的全部改动
（多为 panic 防护与 `extraFileExtensions` 相关修正），并声明由 CI 持续回归。
**任何"看起来像与官方 TS 不同、但不在那份清单里"的差异，才是该报 issue 的。**

对本项目而言，实际遇到的差异就是第 4 节那一个循环推断问题。

---

## 7. 回滚（一条命令）

```yaml
# pnpm-workspace.yaml —— 删掉这三处
overrides:
  'typescript': 'npm:typescript-native-bridge@...' # ← 删
catalog:
  typescript: npm:typescript-native-bridge@... # ← 删
```

```bash
pnpm install
node -e "console.log(require.resolve('typescript'))"   # → 官方 typescript 6.x
```

**不需要改任何源码**。这也是当初选择 TNB 而不是直接上 `typescript@7` 的原因：
替换与回滚都只动一个依赖声明。

---

## 8. 决策记录

| 问题                               | 结论                                                                              |
| ---------------------------------- | --------------------------------------------------------------------------------- |
| 要不要接入                         | **已接入**（`pnpm-workspace.yaml`，已验证 TNB ACTIVE）                            |
| `pnpm run type-check` 现在什么状态 | **0 error** —— 67 个诊断已全部按第 4 节的两类修法修完                             |
| CI 会红吗                          | **不会** —— CI 的类型必须通过的检查是 `vp check`，它不使用 `vue-tsc`                        |
| 编辑器能用吗                       | 能，需要按第 3 节设置 `js/ts.tsdk.path` 并选 Workspace Version                    |
| 收益                               | `vue-tsc -b` 类全程序检查官方实测约 **3×** 提速（TNB 官方基准，本项目未单独测量） |
