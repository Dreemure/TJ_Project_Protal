# 布局与路由：components / layouts 怎么选，一二级路由怎么划

> 适用：`TJ_Project_Protal`（用户端）、`TJ_Project_Admin`（管理端）。
> 两边的路由机制相同：`unplugin-vue-router` 文件式路由 + `vite-plugin-vue-layouts` 的 `setupLayouts`。
> 小程序（`TJ_Project_Mp`）的差异见第 8 节。

## 0. 一句话结论

| 你手里的东西                  | 放哪                                       | 判断依据                                       |
| :---------------------------- | :----------------------------------------- | :--------------------------------------------- |
| 带 `<router-view>` 的“外壳”   | `src/layouts/`                             | 它决定页面**长在什么容器里**，与 URL 无关      |
| 无路由身份、靠 props/插槽复用 | `src/components/` 或页面私有 `components/` | 它**不产生 URL**，也不含 `router-view`         |
| 一个 URL 对应的一段界面       | `src/pages/`                               | 目录即路由（`pages/main/index.vue` → `/main`） |

**先问三个问题**，顺序不要颠倒：

1. 它会被 URL 直接访问吗？→ 是：`pages/`
2. 它里面有 `<router-view>` 吗？→ 有：`layouts/`
3. 它只是被别的页面/组件引用吗？→ 是：`components/`

## 1. 三者边界

| 维度               | layouts             | components              | pages          |
| :----------------- | :------------------ | :---------------------- | :------------- |
| 出现在 URL 里      | 否                  | 否                      | 是             |
| 含 `<router-view>` | 是（唯一职责）      | 否                      | 通常否         |
| 由路由元信息选择   | 是（`meta.layout`） | 否                      | 是（文件路径） |
| 复用方式           | 整页套壳            | props / slots / v-model | 路由跳转       |
| 生命周期           | 跨页面常驻          | 随父级挂载              | 随路由切换     |
| 放业务请求         | ❌ 不要             | 可以（组件自取）        | 可以           |

## 2. layouts：什么时候值得新建

### 2.1 判据（满足任意一条即可考虑）

- **两个及以上页面共享同一外壳**：同样的 Header/侧栏/页脚/面包屑；
- 外壳里有**跨页状态**：登录态、侧栏折叠、顶部页签、全局搜索；
- 外壳需要**统一的滚动/安全区/沉浸式规则**（例如 Protal 的沉浸式白名单）。

### 2.2 不要新建 layout 的情况

- 只有一个页面用——直接写在页面里；
- 差异只是背景色/最大宽度/间距——用 CSS 变量或 props 解决；
- 想“按页面拆 layout”来复用一小块 UI——那是 `components` 的活。

### 2.3 本项目的两个布局

- `TJ_Project_Protal/src/layouts/index.vue`：`Header` + `<router-view>` + `Footer`，带“沉浸式页面”白名单（文件头注释 17–45 行解释了为什么 `/login`、播放页等不显示 Header）。
- `TJ_Project_Admin/src/layouts/index.vue`：`el-container` 侧栏 + 顶栏 + 面包屑 + 页签；`TJ_Project_Admin/src/layouts/blank.vue`：登录页/404 的空白壳，页面里写 `definePage({ meta: { layout: 'blank' } })`。

### 2.4 路由必须被 `setupLayouts` 包裹

`src/router/index.ts` 里：

```ts
export const allRoutes = setupLayouts(buildRouteList(autoRoutes))
```

不包这一层，`src/layouts/**` 不会生效（`vite.config.ts` 里 `Layouts({ defaultLayout: 'index' })` 只是默认值）。

### 2.5 新增一个 layout 的步骤

1. 新建 `src/layouts/<name>.vue`，里面必须有 `<router-view />`；
2. 页面里声明 `definePage({ meta: { layout: '<name>' } })`；
3. 默认布局保持 `index`，其余页面不需要改；
4. 给这个 layout 写一条路由测试（断言 `meta.layout` 生效）。

### 2.6 布局里不要做的事

- 不要 `fetch` 业务数据（登录态除外）——布局会常驻，容易重复请求/脏数据；
- 不要在 layout 里做权限判断——权限属于路由守卫或页面；
- 不要把布局拆成“一个页面一个 layout”的碎片。

## 3. components：什么时候值得抽

### 3.1 判据

- 被 **2 个及以上页面**使用；
- 单页内超过 ~200 行，且有清晰的 props/emits 边界；
- 需要独立单测/Story（表单控件、卡片、空态、骨架屏）。

### 3.2 放哪：全局 vs 页面私有

| 位置                           | 适用           | 例子                                    |
| :----------------------------- | :------------- | :-------------------------------------- |
| `src/components/`              | 跨页面复用     | `Header.vue`、`ClassCards.vue`          |
| `src/pages/<页面>/components/` | 只服务这个页面 | 搜索页的 `SearchKey.vue`、`SortBar.vue` |

这与 `docs/project-structure.md` 第 81–86 行的约定一致：**两个及以上页面用 → 提到 `src/components/`**。

### 3.3 为什么 `vite.config.ts` 要排除 `**/components/**`

`unplugin-vue-router` 会把 `pages/` 下的 `.vue` 都当页面。不排除的话，页面私有组件会生成 `/personal/components/BreadCrumb` 这种脏路由，`typed-router.d.ts` 也会被污染。新增目录时记得检查这条排除规则。

### 3.4 组件 vs composable

- 有模板、有 DOM 结构 → **组件**；
- 只有状态与逻辑（请求、防抖、轮询、表单校验）→ `src/composables/` 的 `useXxx()`；
- 不要把“只为了复用 3 行逻辑”的东西做成组件。

### 3.5 组件接口约定

- props：用 `defineProps<{ ... }>()` 显式类型；布尔值默认 `false`；
- 事件：`defineEmits<{ change: [value: T] }>()`，名字用动词；
- 双向绑定：`defineModel()`，不要手写 `props + emit` 两份；
- 插槽：具名插槽优先于“传组件实例当 prop”。

## 4. 一级 / 二级路由怎么划

### 4.1 定义

- **一级路由**：URL 的第一段，等于一个**模块/导航入口**（`/main`、`/course`、`/personal`、`/result`）；
- **二级路由**：模块内的具体页面（`/course/:id`、`/personal/orders`、`/result/404`）。

### 4.2 文件即路由（本项目）

| 文件                            | 路由               |
| :------------------------------ | :----------------- |
| `src/pages/main/index.vue`      | `/main`            |
| `src/pages/course/[id].vue`     | `/course/:id`      |
| `src/pages/personal/orders.vue` | `/personal/orders` |
| `src/pages/result/404.vue`      | `/result/404`      |

`src/router/build-routes.ts` 只做三件事：首页重定向 → 去掉自动生成的 `/` → 404 兜底。**顺序不能变**，兜底必须最后。

### 4.3 划分原则

1. 一级**不超过 6 个**，且与 Header/菜单一一对应；新增一级 = 新增导航入口，要慎重；
2. 二级用**名词**（`orders`、`settings`），动作用按钮，不要 `/personal/createOrder`；
3. 详情/编辑用动态段（`:id`），不要 `/course/detail?id=`；
4. **不要超过两级**：`/a/b/c/d` 会让面包屑、权限、页签全部变复杂；
5. 同一资源的子页挂在同一级下（课程详情、课程评价都在 `/course/...`）。

### 4.4 路由 meta 约定

| meta     | 用途                                                     |
| :------- | :------------------------------------------------------- |
| `title`  | 页签、面包屑、`document.title`（Admin 的面包屑直接读它） |
| `layout` | 选布局（默认 `index`）                                   |
| `single` | 侧栏按单层展示（多用于详情页）                           |
| `hidden` | 不进菜单/侧栏，但可访问                                  |
| `auth`   | 需要登录（守卫用）                                       |

### 4.5 面包屑/菜单/页签

- 一级 = 菜单名（Admin 的 `menuList` 节点）；
- 二级 = 当前页 `meta.title`；
- 页签 = 一级 + 二级拼出来的标题，所以 `meta.title` 必须写，不能靠页面内标题。

### 4.6 权限不要放在路由上做数据权限

`meta.roles` 只决定“菜单可见/路由可进”；**数据归属**（只能看自己的订单、只能改自己的课程）必须在接口或服务层校验，否则改 URL 就绕过了。

## 5. 常见反模式

1. 把 Header 写成组件塞进每个页面——等于手写 layout；
2. 一个页面一个 layout，`layouts/` 变成第二个 `pages/`；
3. 用目录层级伪装路由层级（`/a/b/c/d`）；
4. 页面私有组件放 `src/components/`，全局组件放页面目录；
5. 在 layout 里请求业务数据；
6. 全量 `keep-alive`（内存与状态污染）；
7. 面包屑/页签各自拼字符串，和 `meta.title` 不同步。

## 6. 迁移现有页面的顺序

1. 列出现有路由（`typed-router.d.ts` 或 `vue-router/auto-routes`）；
2. 标注每页的“外壳”：哪些页共享同一 Header/侧栏；
3. 把外壳抽成 `layouts/`，页面里删掉重复的 Header/Footer；
4. 把重复出现的块抽到 `src/components/`（≥2 页）或页面 `components/`（1 页）；
5. 回归：路由跳转、滚动位置、登录态、面包屑、页签。

## 7. 检查清单

- [ ] 新页面放在 `src/pages/` 下，路径即 URL；
- [ ] 含 `<router-view>` 的才放 `layouts/`；
- [ ] `definePage` 的 `meta.title` 已填；
- [ ] 页面私有组件在页面目录，不在 `src/components/`；
- [ ] 一级路由没有超过 6 个；
- [ ] 没有 `/a/b/c` 三级以上的路由；
- [ ] layout 里没有业务请求；
- [ ] 权限做了接口侧校验，不只靠 `meta.roles`；
- [ ] 新增 `components` 目录已确认被 Router 排除；
- [ ] 路由测试通过（`build-routes` 的单测 + 页面冒烟）。

## 8. 小程序（TJ_Project_Mp）的差异

- 路由在 `src/pages.json` 注册，没有 `<router-view>` 嵌套，**不存在 layouts 概念**；
- 一级 ≈ tabBar 页面（首页/分类/购物车/我的），其余是普通页面；
- 组件放 `src/components/`，uni-app 的 easycom 会自动注册，不需要手动 import；
- 页面私有组件可以放 `src/pages/<页>/components/`，但要在 `pages.json` 之外，避免被当成页面；
- 不要把 vue-router 的 `meta`/守卫思路硬套到小程序：登录态与跳转拦截在小程序里用 `onShow` + 请求拦截器更自然。
