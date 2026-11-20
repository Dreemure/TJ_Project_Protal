# 开发规范

> 这份文档是**动手写代码前**要读的那一份。它只记录「本项目怎么写的」，
> 以及与老项目 `tj-protal` 不同、因而最容易写错的地方。
>
> 技术栈对照与逐页迁移清单不在这里，见 [`migration-conventions.md`](migration-conventions.md)。

---

## 1. 总原则

1. **显式优于隐式**：没有配 auto-import，所有 Vue API 都要 `import`（见 §3）。
2. **样式优先 UnoCSS**，只有品牌语义（按钮等）才用 shortcut；颜色只用语义色名，不写死十六进制（见 §5）。
3. **一个概念只在一处定义**：文案在 `messages.ts`、色板在 `base.scss`、站点信息在 `config/seo.ts`。
4. **不用老项目的写法兜底**：迁移不是翻译，老项目里靠 `any`、靠 `:key` 强制重挂、靠 `Object` 传参的地方都要在本项目里收敛成类型。

---

## 2. 目录与命名

| 位置                | 放什么                                                                   | 不放什么                                  |
| :------------------ | :----------------------------------------------------------------------- | :---------------------------------------- |
| `src/pages/<页面>/` | 页面组件 `index.vue`、该页面专属的 `components/`、`types/`、`index.scss` | 跨页面复用的东西                          |
| `src/components/`   | 跨页面公共组件（`Header` / `Footer` / `ClassCards` …）                   | 只有某个页面用的组件                      |
| `src/api/`          | 按**后端微服务**拆分的接口与 TS 类型                                     | 组件状态、页面逻辑                        |
| `src/composables/`  | 可复用的组合式函数（`usePageSeo` …）                                     | 一次性逻辑                                |
| `src/config/`       | 站点级配置（`seo` / `proxy` / `global` / `style`）                       | 组件里能算出来的东西                      |
| `src/utils/`        | 无状态工具（`request` / `tool` / `sha3Helper` …）                        | 依赖组件生命周期的逻辑（那是 composable） |
| `src/stores/`       | Pinia store（`user` / `language` / `dataCache` …）                       | 只在单个组件里用的临时状态                |

命名：

- **组件文件用 PascalCase**（`HeaderSearch.vue`），页面目录用小写（`classSearch/`）。
- **组件名与其文件名一致**，`defineProps` 用 TS 泛型写法而不是运行时 `type: Object`。
- 类型名**以后端 VO/DTO 名为准**（`CourseVO` / `LearningLessonVO`），
  页面仍在用的旧名用 `export type 旧名 = 新名` 保留，不要两边各定义一份。

---

## 3. Vue 文件结构

**块顺序固定**，不要调整：

```vue
<script setup lang="ts">
// 1) vue / 三方库
// 2) @/api
// 3) @/components
// 4) 相对路径（./components/Xxx.vue）
</script>

<template>
  <!-- ... -->
</template>

<style lang="scss" scoped src="./index.scss"></style>
```

规则：

- **`<script setup lang="ts">` 必须在最前**，`<style>` 只在需要时才写，样式多时抽到同目录 `index.scss`。
- **没有配置 auto-import**（`vite.config.ts` 里 `AutoImportDeps` 没有被 `plugins` 使用，只导出给需要它的场景）。
  所以 `ref` / `computed` / `onMounted` 都要显式 `import { ... } from 'vue'`。
  唯一例外是 `defineModel` / `defineProps` / `defineEmits` / `defineExpose` 这类**编译器宏**，它们不需要 import。
- **禁止 `any`**：`vp check` 里 `typescript/no-explicit-any` 是 error。
- 描述清楚变量、函数和布尔条件的意义，每行写一个语句。较长的参数和对象分行，模板中的复杂条件和计算提到具名变量或计算属性。
- 组件的**副作用边界**要清楚：请求、`window` 监听、定时器都在 `onMounted` / `onBeforeUnmount` 成对出现。

---

## 4. 接口调用

### 4.1 响应结构与取数

响应拦截器返回的是**整个** `{ code, msg, data }`，不是 `data`：

```ts
import { unwrapData } from '@/api/types'

const res = await getClassCategorys()
const list = unwrapData(res) // 同时判 code 并取出 data，拿不到就是 undefined
```

- 需要"拿数据 + 兜底"时用 `unwrapData`；需要自己判断 `code` 时直接读 `res?.code`。
- **错误提示由拦截器统一处理**，业务代码里的 `catch` 只做状态复位，不要再弹一次提示
  （否则同一个错误会弹两遍）。

### 4.2 id 精度：一律用 `Id`，禁止 `Number()`

后端雪花 id 是 19 位，超出 JS `Number.MAX_SAFE_INTEGER`，`Number(id)` 会静默截断成另一个 id
（症状：详情页打不开、下单打到别人订单）。

```ts
import type { Id } from '@/api/types'

const id = ref<Id>('1234567890123456789') // 字符串原样保存、原样提交
```

参与比较用 `sameId(a, b)`，不要用 `===` 直接比字符串和数字。

### 4.3 分页参数

后端分页统一是 `PageQuery`：**页码字段是 `pageNo`，不是 `page`**。
返回值统一是 `PageDTO<T>`（`{ total, pages, list }`），不是裸数组。

### 4.4 请求放哪一层

- 所有 HTTP 调用写在 `src/api/*.ts`，组件里不出现 `request({...})` 字面量。
- 请求的**类型**（`CoursePageQuery` 等）与请求函数放在同一个文件里。

---

## 5. 样式

### 5.1 三层优先级

1. **UnoCSS 工具类**（默认选择）
2. **`uno.config.ts` 的 shortcut**（品牌语义：`bt` / `bt-grey` / `card` / `fx-sb` …）
3. **`<style scoped>` / SCSS**（组件私有样式：伪元素、复杂选择器、动画）

全局主题变量、标签默认样式和组件库的全局覆盖集中在 `src/assets/scss/base.scss`。SCSS 每行一条声明，选择器及其声明各自分行。

新增工具类前先确认 UnoCSS 能不能直接生成。**常用断点变体写法**：

```html
<div class="grid grid-cols-4 gap-20px max-md:(grid-cols-2 gap-12px) max-sm:grid-cols-1"></div>
```

`transformerVariantGroup` 已启用，所以 `hover:(bg-main text-white)` 等价于写两个类。

### 5.2 色板：只用语义色名

所有颜色都是 CSS 变量（定义在 `src/assets/scss/base.scss`），UnoCSS 把它们映射成语义名：

| 类别           | 可用名字                                                                                                          |
| :------------- | :---------------------------------------------------------------------------------------------------------------- |
| 主题           | `main` / `hover` / `active` / `success` / `warning` / `danger` / `danger-hover` / `danger-active` / `danger-soft` |
| 背景与分割线   | `surface` / `surface-2` … `surface-6`                                                                             |
| 文字层级       | `ink` / `ink-2` / `ink-3` / `ink-4` / `ink-5` / `ink-7`                                                           |
| 视频页深色文字 | `dim-1` / `dim-2`                                                                                                 |

⚠️ **不要写死十六进制**（`text-[#333]`）。写死之后换肤/调色时它不会被一起改到，
而且 `src/__tests__/unoClasses.spec.ts` 只校验"类名能不能生成 CSS"，不会替你发现颜色不一致。

> 极少数需要"这个位置就应该是这个中性灰"的地方（如搜索框底色 `bg-[#edf0f4]`）允许用字面量，
> 但要在 review 时明确这是刻意的，而不是不知道有语义色。

### 5.3 px 会被转成 rem

`postcss-pxtorem` 的 `rootValue` 是 16，所以 **16px = 1rem**。
不需要手动换算，直接写 px。

⚠️ **媒体查询里的 px 不参与转换**，所以断点里的 `768` 是真实像素，不会随根字号漂移。

---

## 6. 状态与请求 hook：用 `vue-hooks-plus`，但要知道边界

本项目用 [`vue-hooks-plus`](https://inhiblabcore.github.io/docs/hooks/) 替代手写样板：

| 场景                                       | 用什么                                        |
| :----------------------------------------- | :-------------------------------------------- |
| 需要 `loading` / 重取 / 结果缓存的数据请求 | `useRequest`（配 `formatResult: unwrapData`） |
| 布尔开关（弹窗、下拉、抽屉）               | `useBoolean`                                  |
| 防抖 / 防重复提交                          | `useDebounceFn` / `useLockFn`                 |
| 定时轮询                                   | `useInterval`                                 |
| 跨会话保留的小状态（如搜索历史）           | `useLocalStorageState`                        |
| DOM 事件（含自动卸载）                     | `useEventListener`                            |

**边界与易错点**：

1. **`useBoolean` 返回的是 `Readonly<Ref<boolean>>`，不能用于 `v-model`。**
   所以 Dialog / Drawer 要写成 `:visible` + `@update:visible`（行为与 `v-model` 一致）：

   ```vue
   <Dialog :visible="visible" @update:visible="setVisible" />
   ```

2. **带 `onSuccess` 时，`formatResult` 必须包一层箭头函数**，否则泛型 `TData` 会退化成 `{}`：

   ```ts
   useRequest(fetcher, {
     formatResult: (res) => unwrapData(res),
     onSuccess: (list) => {
       /* list 类型正确 */
     },
   })
   // ✗ formatResult: unwrapData  ← 同时传 onSuccess 时类型会丢
   ```

3. **`useDebounceFn` 返回的是 `{ run, cancel, flush }` 对象，不是函数**，要写 `onBlur.run()`。
   第二个参数是 `DebounceOptions` 对象（`{ wait: 120 }`），不是数字。

4. **不是所有 hook 都存在**：本版本里有 `useLocalStorageState`（不是 `useLocalStorage`）、
   没有 `useClickAway`。用之前先在 `node_modules/vue-hooks-plus/es/` 下确认目录名，
   不要凭记忆写 —— 拼错的 hook 会直接是 `undefined is not a function`。

5. **"请求但不需要渲染状态"的场景仍然直接调接口**：比如"保存兴趣"这种一次性动作，
   结果只用来弹提示 / 关弹窗 / 重拉列表，套 `useRequest` 只会平白多出用不到的 `loading` / `data`。

---

## 7. 提交前自检

```bash
pnpm check        # 格式 + Lint + 类型检查，CI 用的就是它
pnpm test:unit    # 单测（含 UnoCSS 类名有效性校验）
```

仓库配了 staged hook（`vite.config.ts` 的 `staged: { '*': 'vp check --fix' }`），
提交时会自动跑一遍并**自动修复格式**。但 hook 只检查**暂存的文件**，
所以改动跨多个文件时建议本地完整跑一次 `pnpm check`。
