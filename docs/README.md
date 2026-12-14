# 文档索引（TJ_Project_Protal）

主 [`README.md`](../README.md) 只保留「是什么 / 怎么跑起来 / 有哪些命令 / 核心约定」。
**任何"为什么这么写"的细节都在本目录**，按主题一份文档，避免 README 变成几千行的流水账。

| 文档                                                       | 讲什么                                                                                                                    | 什么时候读                 |
| :--------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------ | :------------------------- |
| [development-conventions.md](development-conventions.md)   | 开发规范：代码风格、目录与命名、UnoCSS 与色板、接口调用约定、id 精度、vue-hooks-plus 的使用边界                           | **动手写代码前**必读       |
| [project-structure.md](project-structure.md)               | 目录结构逐层说明：每个目录放什么、不放什么，以及 `src/api` / `src/pages/<页面>` 的组织方式                                | 找不到文件该放哪时         |
| [mobile-adaptation.md](mobile-adaptation.md)               | 移动端适配与窄屏缩放：四档视口、F12 等比例缩放原理、栅格降级、px→rem、Header 折叠、易错点                                 | 改布局 / 加新页面时        |
| [skeleton-screens.md](skeleton-screens.md)                 | 骨架屏规范：PrimeVue Skeleton 公共组件（栅格/列表/卡片/详情）、零 CLS 对齐原则与全站页面覆盖清单                          | 新建异步页面 / 调加载态时  |
| [seo.md](seo.md)                                           | SEO：站点级与页面级配置、索引策略三分类、结构化数据、构建期产物、`VITE_SITE_URL`                                          | 新增页面 / 改标题描述时    |
| [i18n.md](i18n.md)                                         | 多语言：目录职责、三条铁律、切换语言同步了哪些东西、**怎么加文案 / 怎么加一门语言**                                       | 写文案或改语言逻辑时       |
| [testing.md](testing.md)                                   | 测试：单测覆盖了什么、UnoCSS 类名校验的原理、e2e 的边界（为什么不断言业务数据）                                           | 加测试 / 排查测试失败时    |
| [continuous-integration.md](continuous-integration.md)     | CI：六个 job 的职责、为什么这么设计、**出问题怎么定位**、需要在仓库里配置什么                                             | CI 红了的时候              |
| [typescript-native-bridge.md](typescript-native-bridge.md) | TypeScript 编译器替换成 `typescript-native-bridge`（tsgo 内核）：接入方式、验证方法、**已知的 67 个诊断与修复方案**、回滚 | 类型检查报出奇怪错误时     |
| [migration-conventions.md](migration-conventions.md)       | 迁移规范：`tj-protal`（Vue 3 + Element Plus）→ 本项目的技术映射表、组件对照、逐页迁移清单                                 | 对照老项目实现时           |
| [migration-features.md](migration-features.md)             | 迁移功能清单：按模块列出「已完成 / 有意简化 / 未实现」                                                                    | 想知道某个功能为什么没做时 |

## 写文档的约定

1. **一份文档一个主题**，跨主题的内容用链接，不要复制粘贴 —— 复制出来的第二份一定会过期。
2. **讲"为什么"而不只是"是什么"**：`<option>` 的取值表谁都能读代码，文档的价值在于记录"为什么不是另一种写法"。
3. **踩过的坑要写进来**，并注明**症状**（用户/开发者看到的现象）而不只是结论 ——
   排查的人是按症状找答案的，不是按结论。
4. 代码片段要能直接照着做，不要写伪代码。
