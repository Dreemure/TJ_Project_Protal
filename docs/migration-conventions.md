# 迁移规范（tj-protal → TJ_Project_Protal）

本文件是**老项目功能迁移到本项目时必须遵守的约定**。所有新增/改写的页面与组件都按这里的规则写。

---

## 1. 总原则

1. **功能对齐老项目，代码风格对齐本项目。** 老项目的写法（Options API、`el-*`、moment、手写原子类）一律不照抄。
2. **样式优先用 UnoCSS 工具类。** 老项目 `style/index.scss` 里的原子类已全部改写成 UnoCSS shortcuts（见 `uno.config.ts`），模板里可以继续用这些类名，但**不要**再新增手写 CSS 类来做布局/间距/字号。只有以下情况才写 `<style scoped lang="scss">`：
   - 复杂选择器（嵌套、伪元素、`::v-deep` 覆盖 PrimeVue）
   - 需要媒体查询的复杂响应式重排
   - 动画 / keyframes
3. **移动端必须可用。** 老项目是 `min-width: 1220px` 固定桌面布局，本项目要去掉这个限制。断点见第 4 节。
4. **不做无谓的创新。** 老项目已有的交互、文案、空状态、loading 行为都要保留。

---

## 2. 技术映射表

| 老项目                                     | 本项目                                                                                     | 说明                                                   |
| :----------------------------------------- | :----------------------------------------------------------------------------------------- | :----------------------------------------------------- |
| `element-plus` 组件                        | **PrimeVue 5**                                                                             | 见下表                                                 |
| `@element-plus/icons-vue`                  | **PrimeIcons**（`<i class="pi pi-*">`）或项目 iconfont                                     |                                                        |
| `moment`                                   | **dayjs**（已装 `duration` 插件）                                                          | 用 `@/utils/tool` 的 `timeFormat` / `amountConversion` |
| `swiper`                                   | Banner 走**自研 `DiffSwiper`**（`pages/main/components/`）；讲师轮播用 PrimeVue `Carousel` | 轮播场景                                               |
| `nprogress`                                | 本项目轻量进度条 `@/utils/progress`                                                        | 无第三方依赖                                           |
| `qrcode.vue`                               | 见「支付二维码」一节                                                                       |                                                        |
| `vite-svg-loader`（`?component` 导入 svg） | `@/assets/*.svg` 用 `<img :src>` 引入                                                      | 不做 svg 组件化                                        |
| `createWebHashHistory`                     | `createWebHistory`（本项目已定）                                                           | 不要改回 hash                                          |
| 集中式路由 `router/modules/*.js`           | `unplugin-vue-router` 文件式路由                                                           | 新增页面 = 在 `src/pages/**` 建文件                    |
| 手写原子类 SCSS                            | **UnoCSS shortcuts**                                                                       | 见第 4 节                                              |
| `@/store/modules/*`                        | `@/stores/*`（pinia setup 语法）                                                           | 已存在，直接用                                         |
| `@/utils/request.js`                       | `@/utils/request.ts`                                                                       | 已改写，勿动                                           |
| `@/api/*.js`                               | `@/api/*.ts`                                                                               | **已完成，直接调用，勿改**                             |

### Element Plus → PrimeVue 组件对照

| Element Plus                        | PrimeVue                                                       | 备注                                                     |
| :---------------------------------- | :------------------------------------------------------------- | :------------------------------------------------------- |
| `el-button`                         | `Button`                                                       | `type="primary"` → `severity="primary"`；`text` → `text` |
| `el-input`                          | `InputText`                                                    | 用 `v-model`                                             |
| `el-input`（带 append/prefix）      | `IconField` + `InputIcon` / `InputGroup`                       |                                                          |
| `el-select` + `el-option`           | `Select`                                                       | `:options` + `optionLabel` / `optionValue`               |
| `el-checkbox` / `el-checkbox-group` | `Checkbox`                                                     | 组用数组绑定                                             |
| `el-radio` / `el-radio-group`       | `RadioButton` + `RadioGroup`                                   |                                                          |
| `el-switch`                         | `ToggleSwitch`                                                 |                                                          |
| `el-dialog`                         | `Dialog`                                                       | `:visible` → `v-model:visible`；`title` → `header`       |
| `el-drawer`                         | `Drawer`                                                       | 移动端菜单用它                                           |
| `el-tabs` + `el-tab-pane`           | `Tabs` + `TabList` + `Tab` + `TabPanels` + `TabPanel`          | `:value` 驱动                                            |
| `el-table` + `el-table-column`      | `DataTable` + `Column`                                         | 用 `#body` 插槽自定义单元格                              |
| `el-pagination`                     | `Paginator`                                                    |                                                          |
| `el-form` / `el-form-item`          | 无直接对应：用 `InputText` + 自写校验                          | 简单错误文案用 `<small class="text-danger">`             |
| `ElMessage`                         | `getToast()?.add({...})`                                       | 见 `@/utils/primevue-feedback`                           |
| `ElMessageBox`                      | `getConfirm()?.require({...})`                                 | 同上                                                     |
| `el-carousel`                       | `Carousel`                                                     |                                                          |
| `el-date-picker`                    | `DatePicker`                                                   |                                                          |
| `el-progress`                       | `ProgressBar`                                                  |                                                          |
| `el-tag`                            | `Tag`                                                          |                                                          |
| `el-badge`                          | `Badge`                                                        |                                                          |
| `el-avatar`                         | `Avatar`                                                       |                                                          |
| `el-tooltip`                        | `Tooltip`（指令 `v-tooltip`）                                  |                                                          |
| `el-popover`                        | `Popover`                                                      |                                                          |
| `el-menu`                           | `Menu` / `PanelMenu` / `TieredMenu`                            |                                                          |
| `el-breadcrumb`                     | 自行用 `Breadcrumb` 组件或本项目 `@/components/Breadcrumb.vue` |                                                          |
| `el-empty`                          | 本项目 `@/components/Empty.vue`                                |                                                          |
| `el-icon`                           | `<i class="pi pi-xxx" />`                                      |                                                          |
| `el-skeleton`                       | `Skeleton`                                                     |                                                          |
| `el-image`                          | 原生 `<img>` + `object-cover`                                  |                                                          |
| `el-scrollbar`                      | 原生滚动 + UnoCSS                                              |                                                          |
| `el-config-provider`                | 不需要                                                         | PrimeVue 无需包裹                                        |

---

## 3. 代码风格（对齐本项目现有代码）

- **Vue SFC + `<script setup lang="ts">`**，**块的顺序是硬性要求**：
  1. `<script setup lang="ts">`（**必须最上**，文件级说明注释写在 script 块内部）
  2. `<template>`
  3. `<style>`（需要才写；UnoCSS 能表达的就不要写 style 块）

  ```vue
  <script setup lang="ts">
  /** 组件说明…… */
  import { ref } from 'vue'
  </script>

  <template>…</template>

  <style lang="scss" scoped>
  …
  </style>
  ```

  **不要**在 `<script>` 之前放任何 HTML 注释，也不要把 `<template>` 写在 `<script>` 前面。

- **没有配置 auto-import**（`vite.config.ts` 里的 `AutoImportDeps` 未注册进 plugins）。因此
  **所有 Vue API 必须显式 import**：`import { ref, computed, onMounted, watch } from 'vue'`，
  路由 `import { useRoute, useRouter } from 'vue-router'`。**绝对不要**用未导入的 `ref` / `onMounted`。
- **禁止 `any`**（lint 规则 `typescript/no-explicit-any` 为 error）。用 `unknown` + 收窄，或定义接口。
- 优先用**类型化 props / emits**：
  ```ts
  const props = defineProps<{ list: CourseItem[]; loading?: boolean }>()
  const emit = defineEmits<{ (e: 'change', id: number): void }>()
  ```
- 注释用中文，写「为什么」而不是「做了什么」。对外导出的函数写 JSDoc（参考 `src/utils/tool.ts`）。
- 格式化：单引号、无分号（`vp fmt` 会统一）。

---

## 4. 样式与响应式

### 可用方式（优先级从高到低）

1. **UnoCSS 原子类**：`class="flex items-center gap-10px text-14px text-ink-3"`
2. **本项目 shortcuts**（`uno.config.ts` 已定义，沿用老项目类名）：
   - flex：`fx` `fx-fd-col` `fx-1` `fx-sb` `fx-ct` `fx-cl-ct` `fx-al-ct` `fx-wp`
   - 定位：`pt-rt` `pt-at` `pt-fx`
   - 间距：`marg-bt-10/15/20/40` `marg-rt-10/15/20` `pd-10` `pd-tp-10/20/30` `pd-bt-10/20` `pd-lf-10` `pd-rt-10` `pd-lr-10`
   - 文字：`ft-12/14/16/18/20` `ft-wt-400/500/600/700` `ft-cl-1` `ft-cl-2` `ft-cl-des` `ft-cl-err` `ft-cl-wt` `ft-cl-main`
   - 按钮：`bt` `bt-grey` `bt-grey1` `bt-grey2` `bt-red` `bt-red1` `bt-wt` `bt-round` `bt-dis` `font-bt` `font-bt1/2/3/4`
   - 其他：`cur-pt` `br-8` `br-2` `br-4` `bd-non` `card` `card-pad` `divider-b` `img` `text-ellipsis-1/2/3`
3. **SCSS**：仅用于上面第 1 条列出的例外场景。

### 颜色

一律用 `uno.config.ts` 里定义的语义色名，**不要写死十六进制**（除非是设计稿里一次性出现的颜色）：

`main` `hover` `active` `success` `warning` `danger` `danger-hover` `danger-active` `danger-soft`
`surface` `surface-2`…`surface-6` `ink` `ink-2` `ink-3` `ink-4` `ink-5` `ink-7` `white` `black` `dim-1` `dim-2`

### 响应式

断点：`sm:640` `md:768` `lg:1024` `xl:1220` `2xl:1440`。

- 桌面是主形态（老项目设计稿按 1200px 容器画）。
- **`md` 以下必须能用**：栅格降为单列、侧栏改为顶部/抽屉、字号与间距收紧、隐藏纯装饰元素。
- 页宽容器统一用全局 `.container`（已在 `base.scss` 定义为响应式），不要再写死 `width: 1200px`。
- 常用写法：
  ```
  class="grid grid-cols-4 gap-20px max-md:(grid-cols-1 gap-12px)"
  class="w-260px max-md:w-full"
  class="hidden md:block"
  ```
- **注意 `postcss-pxtorem`（rootValue 16）会把 px 转 rem**，所以设计稿 px 值直接写即可（`16px` → `1rem`）。`node_modules` 里的样式不会被转换。

---

## 5. 接口调用

接口层**已经写好且已适配本项目后端**，直接调用即可：

```ts
import { getClassCategorys } from '@/api/class'
import type { CourseCategory } from '@/api/class'

const categorys = ref<CourseCategory[]>([])
const loading = ref(false)

const load = async () => {
  loading.value = true
  try {
    const res = await getClassCategorys()
    categorys.value = res?.data ?? []
  } catch {
    // 拦截器已统一 toast，这里只需保证不崩
    categorys.value = []
  } finally {
    loading.value = false
  }
}
```

**要点**

- `request` 的响应拦截器返回的是**整个 `ApiResponse`**（`{ code, msg, data }`），所以取数据要 `.data`。
- 错误提示由拦截器统一处理（toast / confirm），页面里**不要**重复弹错误提示。
- **后端当前没启动**：所有请求都会失败。因此每个页面必须：
  - 有 `loading` 状态与空状态（用 `@/components/Empty.vue`）
  - 请求失败时用安全默认值（`?? []` / `?? null`），**不能因为没数据就白屏或报错**
- 页面用到的数据类型：优先用 `src/pages/<页面>/types/*.ts` 里已定义的类型；缺失的再补，补的时候放同目录。

---

## 6. 页面 SEO（本项目已有统一方案）

每个**路由页面**都必须在 `<script setup>` 里声明 SEO：

```ts
import { usePageSeo } from '@/composables/usePageSeo'

usePageSeo({
  title: '我的课程', // 只写页面名，品牌后缀由模板补
  description: '……', // 120~160 字
  canonicalPath: '/personal/myClass', // 必须是 typed-router.d.ts 里真实存在的路径
  indexing: 'protected', // index | noindex | protected | dynamic
})
```

| indexing    | 用于                                                                                 |
| :---------- | :----------------------------------------------------------------------------------- |
| `index`     | 首页 `/main`、课程列表 `/classList`、课程详情 `/classDetails`、优惠券 `/main/coupon` |
| `noindex`   | 搜索结果页 `/classSearch`                                                            |
| `protected` | 登录、支付、个人中心、结果页（`noindex, nofollow, noarchive`）                       |
| `dynamic`   | 详情类页面，配 `dynamicIndex: Boolean(数据已就绪)`                                   |

> 外围 `router-view` 壳（`src/pages/*.vue`，如 `main.vue`、`pay.vue`）**不声明 SEO**。

---

## 7. 每个页面的迁移检查清单

- [ ] 模板结构、文案、交互与老项目一致（含空状态、loading、禁用态）
- [ ] 所有 `el-*` 已换成 PrimeVue；所有 Vue API 已显式 import
- [ ] 样式用 UnoCSS（老类名 -> shortcuts，其余用原子类）；无新增布局用 CSS 类
- [ ] `md` 以下断点检查过：不横向溢出、可正常操作
- [ ] 接口调用按第 5 节；后端不可用时页面优雅降级
- [ ] 已调用 `usePageSeo`，`canonicalPath` 与真实路由一致
- [ ] 没有 `any`、没有未使用变量
- [ ] `vp run type-check` 无本项目页面相关错误

---

## 8. 路由与查询参数契约（**必须严格遵守**）

老项目用 hash 路由 + `/main/index` 这类路径；本项目是文件式路由，路径变了。**迁移时必须换成新路径**，否则跳转会 404。

### 路径对照

| 老项目                             | 本项目                        |
| :--------------------------------- | :---------------------------- |
| `/main/index`                      | `/main`                       |
| `/search`                          | `/classSearch`                |
| `/details`、`/details/index`       | `/classDetails`               |
| `/learning`、`/learning/index`     | `/learning`                   |
| `/ask`                             | `/ask`                        |
| `/askDetails`、`/askDetails/index` | `/ask/askDetails`             |
| `/pay/carts`                       | `/pay/carts`                  |
| `/pay/settlement`                  | `/pay/settlement`             |
| `/pay/payment`                     | `/pay/payment`                |
| `/pay/success`                     | `/pay/success`                |
| `/personal/main/myClass`           | `/personal/myClass`           |
| `/personal/main/<其它>`            | `/personal/<其它>`            |
| `myIntegralRanking`（相对跳转）    | `/personal/myIntegralRanking` |
| `myOrderDetails`（相对跳转）       | `/personal/myOrderDetails`    |
| `/login`                           | `/login`                      |
| `/result/404`                      | `/result/404`                 |
| `/result/success`                  | `/result/success`             |

> 注意：`/` 会重定向到 `/main`；`/main` 才是真正的首页。

### 查询参数契约（跨页面跳转必须一致）

| 目标页                        | 参数                                                                                        |
| :---------------------------- | :------------------------------------------------------------------------------------------ |
| `/classSearch`                | `?type=categoryIdLv1\|categoryIdLv2\|categoryIdLv3&id=<分类id>`；或 `?key=<关键词>`         |
| `/classDetails`               | `?id=<课程id>`                                                                              |
| `/learning`                   | `?id=<课程id>`、`?sectionId=<小节id>`                                                       |
| `/ask`                        | `?id=<课程id>`、`?queryId=<问题id>`、`?type=edit`、`?title=<课程名>`                        |
| `/ask/askDetails`             | `?id=<问题id>`、`?detailsId=<课程id>`、`?name=<课程名>`                                     |
| `/pay/settlement`             | `?courseIds=<id,id,...>`                                                                    |
| `/pay/payment`                | `?orderId=<订单id>`                                                                         |
| `/pay/success`                | `?order=<订单id>`                                                                           |
| `/personal/myOrderDetails`    | `?id=<订单id>`                                                                              |
| `/personal/myExamDetails`     | `?id=<考试记录id>`，另带 `courseName` / `sectionName` / `duration` / `commitTime` / `score` |
| `/personal/myIntegralRanking` | `?rank=<排名>`、`?points=<积分>`                                                            |

---

## 9. 公共组件契约（已迁移完成，直接用，不要重写）

这些组件已经迁移到 `src/components/`，**props / emits 名称与老项目完全一致**：

| 组件                  | props                                               | emits                                           | 说明                                 |
| :-------------------- | :-------------------------------------------------- | :---------------------------------------------- | :----------------------------------- |
| `Empty.vue`           | `type?: boolean`（深色底变体）、`desc?: string`     | —                                               | 空状态，列表为空时用                 |
| `Breadcrumb.vue`      | `data`                                              | —                                               | 首页项跳 `/main`                     |
| `MainTitle.vue`       | `title`、`more?`、`moreUrl?`（默认 `/classSearch`） | —                                               | 标题 + 「更多」                      |
| `ClassCards.vue`      | `data`、`type?: 'default' \| 'search' \| 'like'`    | —                                               | 课程卡片；点击跳 `/classDetails?id=` |
| `CouponCards.vue`     | `data`、`type?: number`                             | —                                               | 优惠券卡片；`type===1` 出「去使用」  |
| `TableSwitchBar.vue`  | `data`                                              | `changeTable`（载荷 `number`）                  | 切换条                               |
| `AskChapterItems.vue` | `data`                                              | `checkChapter`（同时兼容老拼写 `checkCahpter`） | 载荷类型 **`string \| number`**      |
| `Result.vue`          | `bgUrl?`、`title`、`tip`、`type?` + 默认插槽        | —                                               | 结果页插图与文案                     |

共用类型从 `@/components/types` 导入：`CategoryNode`、`CourseCardData`、`CouponCardData`、`TableSwitchItem`、`ChapterFilterItem`。

> 这些组件**不发请求**，没有内部 loading；列表为空由页面自己用 `Empty.vue` 兜底。

---

## 10. 已知环境限制

- **后端 `TJ_Project_Api` 未启动**：`src/config/proxy.ts` 里的 host 连不通。开发时页面应展示友好的空状态；需要联调时再起后端。
- 页面里**已有的 `usePageSeo(...)` 调用是上一轮 SEO 工作的成果，必须保留**（含 `title` / `description` / `canonicalPath` / `indexing` / `jsonLd` 参数），只在其之上补齐模板与交互，不要删改或重写这段。

---

## 11. vue-hooks-plus（**优先使用**，不要再手写等价逻辑）

项目已引入 `vue-hooks-plus@2.4.3`。凡是下面这类「手写 ref + try/catch/finally + 定时器 + 防抖」的逻辑，
**一律优先换成对应的 hook**。注意本项目**没有开启 auto-import**，需要显式 `import { useRequest } from 'vue-hooks-plus'`。

### 数据请求：`useRequest`（最重要）

替代页面里手写的 `const loading = ref(false)` + `try/catch/finally`：

```ts
import { useRequest } from 'vue-hooks-plus'
import { unwrapData } from '@/api/types' // 纯类型/纯函数，不依赖 axios 与 router
import { getClassList } from '@/api/class'

// 自动执行；data 是解包后的业务数据（不是整个 { code, msg, data }）
const {
  data: list,
  loading,
  run,
  refresh,
} = useRequest(() => getClassList(id), {
  formatResult: unwrapData,
})
```

**`useRequest` 返回**：`data` / `loading` / `error` / `params` / `run` / `runAsync` / `refresh` / `refreshAsync` / `cancel` / `mutate`。

**常用选项**（都可用 ref 传响应式值）：

| 选项                                  | 用途                                                 |
| :------------------------------------ | :--------------------------------------------------- |
| `manual: true`                        | 不自动执行，手动 `run()`（表单提交、按需加载）       |
| `defaultParams: [x]`                  | 首次执行的参数                                       |
| `ready: ref`                          | 条件满足才发请求（例如等 id 就绪）                   |
| `refreshDeps: [ref]`                  | 依赖变化自动重跑（替代手写 `watch` + 请求）          |
| `formatResult: unwrapData`            | 解包统一响应体，**必传**                             |
| `initialData`                         | 首屏兜底值（如 `[]`），避免 `undefined` 判断         |
| `debounceWait` / `throttleWait`       | 搜索类请求防抖/节流                                  |
| `pollingInterval`                     | 轮询（支付结果查询）                                 |
| `onSuccess` / `onError` / `onFinally` | 回调；错误提示已由拦截器统一处理，这里只做业务副作用 |

> `data` 为 `undefined` 时页面必须兜底（`list ?? []`），并且**仍然要用 `Empty.vue` 渲染空状态**。

### ⚠️ `useRequest` 是**按需**用的，不要无脑套

`useRequest` 的价值在于**管理「取数据来渲染」的状态**（data / loading / 分页 / 重取 / 轮询）。
它**不是** HTTP 的通用包装器。判断标准：

**✅ 保留 `useRequest`** —— 请求结果用于渲染，且满足至少一条：

- `data` 被模板或 computed 读取（列表 / 详情 / 分类树 / 下拉选项）；
- 需要 loading 骨架、空状态、分页、切 tab/筛选重取（`refreshDeps`）、轮询（`pollingInterval`）、或 `manual` 重取后仍用于渲染。

**❌ 换回 axios（直接 `await` `@/api/*`）** —— 满足任意一条：

- 它是**动作**：提交 / 保存 / 删除 / 领取 / 签到 / 采集 / 上报 / 上传 / 申请 / 登录 / 注册 / 退出；
- 它的 `data` 在模板和 computed 里**根本没被读取**，只是 `await` 之后写 store / 跳转 / 弹提示；
- 一次性的、条件性的后续请求。

```ts
// ❌ 不必要的 useRequest：登录只是「做完就跳转」
const { run: doLogin } = useRequest(userLogins, { manual: true, formatResult: unwrapData })

// ✅ 直接调用即可
const submitting = ref(false)
const doLogin = async () => {
  if (submitting.value) return // 原来就有提交态时才保留这个 ref
  submitting.value = true
  try {
    await userLogins(params)
    // …写 store / 跳转
  } catch {
    // 拦截器已统一提示，页面不要重复弹
  } finally {
    submitting.value = false
  }
}
```

> 同理：动作类 handler **不要**再套 `useLockFn`。提交标志本身已经防重，
> 而 `useLockFn` 是「整个组件一把锁」，会在 A 行请求在途时把 B 行的点击一起丢掉，
> 属于可观察的行为变化（多行列表的删除/领取尤其明显）。

### 其他可替换项

| 手写逻辑                                | 换成                                                                                               |
| :-------------------------------------- | :------------------------------------------------------------------------------------------------- |
| `const visible = ref(false)` + 开/关/切 | `useBoolean(false)` → `[visible, { setTrue, setFalse, toggle, set }]`                              |
| 两个值之间切换（tab、模式）             | `useToggle(left, right)`                                                                           |
| 多字段状态一起改                        | `useSetState({ ... })`                                                                             |
| 计数器（数量、步骤）                    | `useCounter(0, { min, max })`                                                                      |
| `setTimeout` / `setInterval`（含清理）  | `useTimeout(fn, delay)` / `useInterval(fn, delay)`（`delay` 传 `undefined` 即停止）                |
| 倒计时                                  | `useInterval` + `useCounter`（本库**没有** `useCountDown`）                                        |
| 搜索输入防抖 / 滚动节流                 | `useDebounceFn(fn, { wait })` / `useThrottleFn(fn, { wait })`                                      |
| 防重复提交（支付、下单）                | `useLockFn(asyncFn)`（并发调用只放行第一次，其余返回 `undefined`）                                 |
| `document.title`                        | 不用换 —— 本项目统一走 `usePageSeo`                                                                |
| 本地/会话存储                           | `useLocalStorageState` / `useSessionStorageState`（注意：用户态已由 pinia persist 负责，不要重复） |
| 滚动监听 / 元素尺寸                     | `useScroll` / `useSize` / `useElementBounding` / `useResizeObserver`                               |
| 窗口尺寸 / 媒体查询判断                 | `useWinResize` / `useMedia`（移动端适配优先用 UnoCSS 断点，JS 判断才用它）                         |
| 无限滚动                                | `useInfiniteScroll`                                                                                |
| 复制到剪贴板                            | `useLockFn` 无对应，用 `navigator.clipboard`；本库无 `useCopyToClipboard`                          |

### 明确**不要**用的

- `useTitle`：会绕过 `usePageSeo`，本项目 SEO 已统一，禁止使用。
- 任何会替代 pinia 的状态持久化 hook：用户态由 `stores/user.ts` 的 persist 负责。

---

## 12. 后端契约事实（`TJ_Project_Api`，**以它为准**）

后端源码就在工作区：`TJ_Project_Api/`（973 个 Java 文件）。联调前必须知道下面几件事。

### 12.1 网关与地址

- 网关 `tj-gateway` 端口 **10010**（`docker/nacos/gateway-service.yaml`）。
- 路由规则：`Path=/<服务名>/**` + `default-filters: StripPrefix=1`。
  即 `http://127.0.0.1:10010/<前缀>/v2/xxx`，`/v2` 是**子服务自己的**前缀。
- `src/api/prefix.ts` 的 10 个前缀（`/search` `/course` `/learning` `/media` `/promotion` `/exam` `/trade` `/user` `/auth` `/remark`）**与网关路由逐条一致**，无需改动。
- `src/config/proxy.ts` 的 `local` 原为 `http://locahost:10010`（**拼写错误**，本地永远连不上），已修为 `http://localhost:10010`；host 后面**不带 `/api`**。

### 12.2 Long 的序列化：**小数字是 number，雪花 id 仍是 string**

`tj-common` 的 `Fastjson2Config` 原先开了 `JSONWriter.Feature.WriteLongAsString`（**所有** Long → 字符串），
该特性**已移除**；但保留的 `JSONWriter.Feature.BrowserCompatible` 仍有「超范围整数转字符串」的行为。

用真实的 fastjson2 jar 实测（`fastjson2-2.0.65`）：

| 配置                            | 雪花 id `1587999779978223618` | 小 id `42` | `total` `123` |
| :------------------------------ | :---------------------------- | :--------- | :------------ |
| `WriteLongAsString`（已移除）   | `"1587999779978223618"`       | `"42"`     | `"123"`       |
| **`BrowserCompatible`（当前）** | **`"1587999779978223618"`**   | `42`       | `123`         |
| 两个都不开                      | `1587999779978223618`         | `42`       | `123`         |

依据：`FieldWriterInt64` 里 `writeAsString = browserCompatible && !TypeUtils.isJavaScriptSupport(value)`。

**为什么必须保留 `BrowserCompatible`**：本项目 id 是雪花号（≈1.9e18），超过 JS 的
`Number.MAX_SAFE_INTEGER`（2^53-1 ≈ 9.0e15）。实测 `1587999779978223618` 转成 JS number 后
变成 **`1587999779978223600`** —— 一旦当成数字，id 就被**静默改写**，详情/更新/删除都会打到错的记录上。

**因此前端必须遵守**：

- **id 一律当字符串处理**：`route.query.id` 原样传给接口，**不要** `Number(...)`（会截断雪花 id）。
- 需要比较两个 id 时用 `sameId(a, b)`（即 `String(a) === String(b)`），不要直接 `===`。
- `PageDTO.total` / `pages` 以及分页参数是**小数字**，按 `number` 处理即可（实测为 JSON 数字）。
- 类型上用 `Id = number | string`（见 `@/api/types`），不要写死 `number`。

> **决定（2026-10）**：保留 `BrowserCompatible`，**不**把雪花 id 变成 JSON 数字。
> 理由就是上面实测的精度丢失 —— 那会让详情/更新/删除静默打到错的记录上。
> 所以「id 是字符串」是本项目的**既定契约**，不是待修的问题；
> 需要改的是**前端不要把它数值化**（已全仓修正 16 处 `Number(route.query.x)` 截断点）。
>
> 注意 id 是**混合**的：`question_biz.biz_id` 这类小号在 JSON 里是 `number`（如 `1`、`14`），
> 雪花号是 `string`。所以 `Id` 必须是联合类型，且比较一律走 `sameId`。

### 12.3 认证方式

- 业务请求带 `Authorization: <access token>`（**裸 token，不加 `Bearer ` 前缀**）。
- **refresh token 写在 HttpOnly Cookie 里**，所以 axios 必须 `withCredentials: true`
  （原先为 `false`，会导致 token 过期后无法刷新，已修）。网关 CORS 已开 `allow-credentials: true`。
- 登录/刷新在 `/auth/v2/accounts/*`；`/user/v2/**` 的注册与验证码、`/pay/notify/**` 是白名单。

### 12.4 `src/api/**` 已按后端 DTO 对齐（2026-10 完成）

`src/api/**` 已逐个对照后端 VO/DTO 重写完毕，**不再需要页面侧 `as unknown as` 兜底**。
下表是这一轮修掉的典型不一致，留作对照（避免以后又按老印象写）：

| 曾经的错误声明                                                        | 后端真实契约                                                                                          |
| :-------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------- |
| `postQuestions/putQuestions`：`{title, content, courseId, catalogId}` | `QuestionFormDTO`：`{courseId, chapterId, sectionId, title, description, anonymity}`                  |
| `putLiked`：`{type, targetId}`                                        | `LikeRecordFormDTO`：`{bizId, bizType, liked}`（走 `/remark/v2/likes`）                               |
| `getAskList` / `getAllNotes` / `getReply`：数组                       | `PageDTO<T>`：`{total, pages, list}`                                                                  |
| `classSeach` / `getExamList` / `getOrderListes` / `getMyCoupon`：数组 | `PageDTO<T>`                                                                                          |
| 分页入参 `page`                                                       | `pageNo` / `pageSize`                                                                                 |
| `getClassChapter`：`{id, name, catalogId}`                            | `CataSimpleInfoVO`：`{id, name, index, cIndex, chapterIndex}`（`index` 是字符串）                     |
| `notes.ts` 的 `likeed/unLikeed` → `/learning/v2/note/{id}`            | 该路径不存在；点赞统一走 `POST /remark/v2/likes`（`bizType='NOTE'`）                                  |
| 登录返回对象、`/auth/v2/code/verifycode`、`/auth/v2/users/register`   | 登录返回 **token 字符串**；验证码是 `/user/v2/users/verify-code`、注册是 `/user/v2/students/register` |
| 用户字段 `nickname` / `avatar` / `phone`                              | `UserDetailVO`：`name` / `icon` / `cellPhone`                                                         |
| 订单 `payAmount` / `amount` / `orderNo` / `qrCodeUrl`                 | `realAmount` / `totalAmount`；`getPayUrl` 返回 **string**                                             |

### 12.5 本轮新增的后端接口（都已实现并通过编译）

| 能力          | 接口                                   | 说明                                                                                                                                        |
| :------------ | :------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------ |
| 练习/考试取题 | `POST /exam/v2/exams`                  | body `{sectionId, type?, courseId?}` → `{examId, questions[{id,name,type,score,options[{key,content}]}]}`；**不返回答案**                   |
| 交卷判分      | `POST /exam/v2/exams/details`          | body `{id, examDetails[{questionId,answer,questionType}]}` → `{score, passed}`；判分顺序无关，`passed` = 得分率 ≥ 60%（总分 0 不通过）      |
| 我的考试记录  | `GET /exam/v2/exams/page`              | `PageDTO<ExamRecordVO>`，仅已交卷                                                                                                           |
| 考试批阅详情  | `GET /exam/v2/exams/details?id=`       | `ExamRecordDetailVO`，含 `details[]`（有 `correctAnswer` / `analysis`）                                                                     |
| 收藏          | `POST /remark/v2/collects`             | body `{bizId, bizType, collected}`，与点赞同构                                                                                              |
| 收藏状态      | `GET /remark/v2/collects/list?bizIds=` | `Set<number>`                                                                                                                               |
| 我的收藏      | `GET /remark/v2/collects/page`         | `PageDTO<CollectVO>`；`title`/`coverUrl` 由 gRPC 补，取不到时**字段缺失**                                                                   |
| 消息分页      | `GET /message/v2/inboxes`              | `PageDTO<MessageVO>`，支持 `type` / `read` 筛选                                                                                             |
| 标记已读      | `PUT /message/v2/inboxes/{id}/read`    | 校验归属                                                                                                                                    |
| 全部已读      | `PUT /message/v2/inboxes/read-all`     |                                                                                                                                             |
| 未读数        | `GET /message/v2/inboxes/unread-count` |                                                                                                                                             |
| 笔记点赞状态  | `GET /v2/notes/page` 的 `NoteVO.liked` | 由 remark gRPC `IsBizLiked` 填充                                                                                                            |
| 点赞数        | remark gRPC `GetLikedTimes`            | 数据源是**点赞集合的基数**（`SCARD likes:set:biz:type:{bizType}:{bizId}`）；`NoteVO.likedTimes` / `ReplyVO.likedTimes` 都走它，查不到为 `0` |

> ⚠️ **不要**用 `likes:times:type:{bizType}` 这个 ZSet 查点赞数 —— 它是「待通知增量队列」（`ZPOPMIN` 取走即删），不是计数存储。
>
> `bizType` 的取值以 **后端 SDK 的 `com.tjxt.tjmicroservice.Constants.LikeBizType`** 为唯一真相源
> （`QA` / `NOTE` / `COURSE`），前端的 `LIKE_BIZ_TYPE` 只是它的镜像，改一处必须同步另一处。

> 新增表：`tj_exam.exam_record`、`tj_exam.exam_record_detail`、`tj_remark.collect_record`（见 `db/schema.sql`）。
