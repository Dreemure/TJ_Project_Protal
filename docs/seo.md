# SEO

> 本项目是**客户端渲染的 SPA**，但 SEO 该做的一样没少：canonical、og/twitter 卡片、
> 结构化数据、`robots.txt` / `sitemap.xml` 都在。这份文档说明配置在哪一层、
> 索引策略怎么选、以及几个只有踩过才知道的坑。

---

## 1. 三层职责

| 层     | 位置                                       | 负责                                                                            |
| :----- | :----------------------------------------- | :------------------------------------------------------------------------------ |
| 站点级 | `src/config/seo.ts`                        | 站点名、域名、品牌实体、默认图、社交账号；`absoluteUrl` / `assetUrl` 等拼接工具 |
| 页面级 | `src/composables/usePageSeo.ts` + 各页调用 | 每个页面的 title / description / canonical / 索引策略 / JSON-LD                 |
| 构建期 | `scripts/vite-plugin-seo-files.ts`         | 生成 `dist/robots.txt` 与 `dist/sitemap.xml`                                    |

> 站点级里引用到的两张图（`/og-default.jpg`、`/logo.png`）是**直接提交在 `public/` 里的静态资源**，
> 不由构建产出 —— 尺寸与用途见下面第 5.1 节。

**域名只能有一个来源**：所有绝对地址都经 `absoluteUrl()`，
页面里**不允许硬编码域名**（换域名时漏改一处就是一个错误的高亮链接或 canonical）。

---

## 2. 页面怎么声明

```ts
import { usePageSeo } from '@/composables/usePageSeo'

// 静态文案
usePageSeo({
  title: '全部课程', // 不写品牌后缀，模板会补
  description: '……',
  canonicalPath: '/classList',
  indexing: 'index',
})

// 依赖响应式数据（传 getter）
usePageSeo(() => ({
  title: course.value?.name ?? '课程详情',
  indexing: 'dynamic',
  dynamicIndex: Boolean(course.value?.name),
  canonicalPath: '/classDetails',
}))
```

### `canonicalPath` 的两条规则

1. **必须是真实存在的路由**，且**不要拼随参数变化的 id**
   （`/classDetails?id=123` 这种要写成 `/classDetails`）——
   每个 id 都生成一个 canonical 等于没有 canonical。
2. **`null` 表示"这个页面不该有 canonical"**：404 页用 `null`，
   否则会把一个不存在的地址标成规范页。

---

## 3. 索引策略三分类

`indexing` 的取值与它们各自对应的 `robots`：

| `indexing`      | 输出的 `robots`                | 用在哪些页面                                                                                 |
| :-------------- | :----------------------------- | :------------------------------------------------------------------------------------------- |
| `index`（默认） | `index, follow`                | 首页、课程列表、课程详情、公开课等**要收录**的页面                                           |
| `noindex`       | `noindex, follow`              | **搜索结果页**：不收录参数页（否则每个关键词产生一个重复 URL），但页面里的课程链接仍要能抓到 |
| `protected`     | `noindex, nofollow, noarchive` | 登录、支付、个人中心、结果页                                                                 |
| `dynamic`       | 由 `dynamicIndex` 决定         | 数据未就绪时先按 `noindex, follow` 占位，拿到数据再放开                                      |

`dynamic` 的意义：课程详情页在数据回来之前是个空壳，
**不要让爬虫把这个空壳收录成低质结果**，所以先 noindex，数据到了再切 `index`。

> ⚠️ `googlebot` 只接受 Google 文档列举的单值指令。
> 受保护页面额外输出 `noarchive`（禁止展示缓存快照）；
> 其它情况**不输出该标签** —— 不要把 `robots` 的整串搬过来（`noindex` 在 `googlebot` 里是非法值）。

---

## 4. 结构化数据（JSON-LD）

工具都在 `src/config/seo.ts`，按页面类型选：

| 函数                          | 类型                       | 只应出现在                      |
| :---------------------------- | :------------------------- | :------------------------------ |
| `organizationJsonLd()`        | `Organization`             | **首页**（品牌实体）            |
| `websiteJsonLd()`             | `WebSite` + `SearchAction` | **首页**（站点实体 + 站内搜索） |
| `itemListJsonLd(name, items)` | `ItemList`                 | 列表页（课程列表、搜索结果）    |
| `breadcrumbJsonLd(items)`     | `BreadcrumbList`           | 有面包屑的详情页                |

站点级实体（`Organization` / `WebSite`）**只在首页声明一次**；
在每个页面都塞一遍会被判为重复声明。

---

## 5. 构建期产物与 `VITE_SITE_URL`

```bash
# .env.local
VITE_SITE_URL=https://www.example.com   # 含协议，结尾不要带 /
```

| 情况                 | 结果                                                                                                              |
| :------------------- | :---------------------------------------------------------------------------------------------------------------- |
| 配了 `VITE_SITE_URL` | 生成 `dist/sitemap.xml`，`robots.txt` 里带 `Sitemap:` 行，canonical / og:url 是绝对地址                           |
| 没配                 | **构建仍然成功**，只是不生成 sitemap.xml、robots.txt 里没有 Sitemap 行；运行时 canonical 退化为 `location.origin` |

未配置时**不会**回退到任何写死的占位域名 —— 漏配表现为"相对地址"这种明显可发现的问题，
而不是把假域名写进线上页面。

> CI 的 `build` job 会校验这些产物：`dist/index.html` 与 `dist/robots.txt` 必须存在，
> 配了 `VITE_SITE_URL` 时还必须有 `dist/sitemap.xml`（见 [`continuous-integration.md`](continuous-integration.md)）。

### 5.1 两张分享图是**静态资源**，不由构建产出

`src/config/seo.ts` 引用的两张图**不在构建期生成**，而是直接提交在 `public/` 里、
由 Vite 原样拷到 `dist/` 根目录：

| 文件                    | 尺寸     | 用途                                                           |
| :---------------------- | :------- | :------------------------------------------------------------- |
| `public/og-default.jpg` | 1200×630 | `DEFAULT_OG_IMAGE` —— 默认的 `og:image`（Open Graph 推荐尺寸） |
| `public/logo.png`       | 512×512  | `SITE_LOGO` —— 结构化数据 `Organization.logo`                  |

**它们必须在仓库里**：缺少会让 `og:image` 与 `Organization.logo` 在线上 404，
而这种 404 在本地开发时看不出来（社交平台抓取才暴露）。

> 这两张图原先由一个离线脚本 `scripts/gen-seo-assets.py` 生成（Pillow 绘制，
> 品牌色取自 `index.html` 的 `theme-color`）。那个脚本**已删除** ——
> 它写死了 Windows 字体路径（`C:/Windows/Fonts/msyh*.ttc`），在 Linux / macOS 上跑不了，
> 而产物本身已经稳定，没有必要让仓库长期背着一个只在单一平台可用的工具。
>
> **需要重新生成时**：按上表的尺寸与用途重做即可，品牌色 `#0066b3`（深色端 `#004278`）、
> 强调色 `#ffc43d`，文案为"天机学堂 / 在线 IT 职业教育平台"。改完**记得把新的图一起提交**。

---

## 6. 踩过的坑

### 6.1 `useSeoMeta(getter)` 会静默失效

`useSeoMeta` 在**调用瞬间**就把入参解构了（`const { title, ...meta } = input`）。
传 getter 时解构出来的是 `undefined`，**所有 meta 字段静默丢失**，页面标题变成站点名。

→ 正确做法：传**静态对象**，对象内部的叶子值用 `computed`，
由 unhead 的 VueResolver（`isRef(value) ? toValue(value) : value`）解包。
这件事已经被 `usePageSeo` 封装掉了，所以**页面只调 `usePageSeo`，不要直接碰 `useHead` / `useSeoMeta`**。

### 6.2 空值要返回 `undefined` 而不是空串

`unpackMeta` 会跳过 falsy 值。`og:url` 那里如果返回 `''`，
就会渲染出 `<meta property="og:url" content="">` 这种空标签。

### 6.3 首页的标题排版是特例

首页品牌在**前**（`天机学堂 - 在线IT职业教育 | 黑马程序员旗下品牌`），
与其它页面的 `{页面名} - 天机学堂 | …` 正好相反。
所以首页显式传 `titleTemplate: '%s'` 并把完整标题写进 `title`，其余页面不要传 `titleTemplate`。

---

## 7. 新增页面时的检查清单

- [ ] 调了 `usePageSeo`，`title` 只写页面名（不带品牌后缀）
- [ ] `description` 控制在 120~160 字（`truncate()` 可帮忙截断）
- [ ] `canonicalPath` 是真实路由且不含参数 id
- [ ] `indexing` 选对了分类（要收录 / 不收录 / 受保护 / 动态）
- [ ] 列表页加了 `ItemList`、有面包屑的详情页加了 `BreadcrumbList`
- [ ] 真在首页时才加站点级实体（`organizationJsonLd` / `websiteJsonLd`）
