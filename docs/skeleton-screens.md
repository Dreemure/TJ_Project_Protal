# 骨架屏规范与页面覆盖

> 本项目用 **PrimeVue `<Skeleton>`** 拼装业务形态骨架，统一替代「数据加载中…」纯文本闪屏，
> 核心目标是**降低首屏布局偏移（CLS）**，并在桌面等比缩放与移动端断点下保持与真实内容完全对齐。

---

## 1. 设计原则

1. **形状与高度像素对齐**：骨架的封面高度、行高、圆角和列数直接对齐真实卡片/列表组件，避免数据返回瞬间页面整体跳动。
2. **栅格断点同步**：课程类骨架与真实列表共用同一套 `4 → 2 → 1` 断点（`grid-cols-4 max-md:grid-cols-2 max-sm:grid-cols-1`），双列卡片骨架同步 `grid-cols-2 max-md:grid-cols-1`。
3. **只覆盖首屏/空数据加载态**：首次进入或切换筛选清空结果时显示骨架；翻页或后台刷新已有列表时不整块闪回骨架。
4. **复用 PrimeVue 主题动效**：直接用 `primevue/skeleton`（遵循 Aura 主题与站点 CSS 变量），不再手写散落的 `animate-pulse` 纯灰块。

---

## 2. 公共骨架组件一览

全部位于 `src/components/`：

| 组件                       | 适用形态                                                                                      | 典型调用页面                   |
| :------------------------- | :-------------------------------------------------------------------------------------------- | :----------------------------- |
| `SkeletonCourseGrid.vue`   | 课程卡片 4→2→1 栅格（封面 `160px` / 移动端 `180px` + 标题/讲师/节数/价格）                    | 首页推荐、课程列表、课程搜索页 |
| `SkeletonCourseDetail.vue` | 课程详情头部（封面 + 基本信息 + 报名按钮）与主体区                                            | 课程详情页                     |
| `SkeletonCategorySide.vue` | 首页左侧课程分类导航条                                                                        | 首页分类栏                     |
| `SkeletonList.vue`         | 通用 3 形态骨架：`row`（列表/表格行）、`card`（双列优惠券/收藏卡）、`detail`（概览 + 内容块） | 领券中心、个人中心全系列页面   |

### `SkeletonList.vue` 用法

```vue
<!-- 列表 / 表格 / 消息 / 订单 / 考试记录 -->
<SkeletonList v-if="loading" variant="row" :count="5" />

<!-- 双列卡片：领券中心、我的优惠券、我的收藏 -->
<SkeletonList v-if="loading" variant="card" :count="4" />

<!-- 详情页：我的课程、考试详情、订单详情 -->
<SkeletonList v-if="loading" variant="detail" :count="2" />
```

---

## 3. 页面覆盖矩阵

| 模块            | 页面 / 组件                                                                                       | 骨架实现                                      |
| :-------------- | :------------------------------------------------------------------------------------------------ | :-------------------------------------------- |
| 首页与发现      | `main/index.vue`、`Interest.vue`、`OpenClass.vue`                                                 | `SkeletonCourseGrid` + `SkeletonCategorySide` |
| 首页领券        | `main/coupon.vue`                                                                                 | `SkeletonList (variant="card")`               |
| 课程列表 / 搜索 | `classList/index.vue`、`classSearch/index.vue`                                                    | `SkeletonCourseGrid`                          |
| 课程详情与互动  | `classDetails/index.vue`、`ClassCatalogue`、`ClassAsk`、`Note`、`ask/askDetails.vue`              | `SkeletonCourseDetail` + PrimeVue `Skeleton`  |
| 学习页          | `learning/components/{Note,Practise,Question}.vue`                                                | PrimeVue `Skeleton`                           |
| 交易支付        | `pay/{carts,settlement,payment,success}.vue`                                                      | PrimeVue `Skeleton`                           |
| 个人中心        | `personal/{myClass,myCollect,myCoupon,myExam,myExamDetails,myMessage,myOrder,myOrderDetails}.vue` | `SkeletonList (row / card / detail)`          |

---

## 4. 新增页面接入清单

- [ ] 首屏有异步请求的页面必须带骨架屏，不再渲染纯文本 `数据加载中…`
- [ ] 占位数量（`count`）尽量贴近一屏真实条数，防止数据回来时高度剧烈变化
- [ ] 在 `375px`、`900px`（F12 缩放区间）、`1440px` 三个宽度下检查骨架与真实内容列数一致
- [ ] 跑 `pnpm test:unit`，确认 `unoClasses.spec.ts` 全部类名校验通过
