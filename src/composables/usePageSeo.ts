/**
 * 页面级 SEO 组合式函数。
 *
 * 背景：
 *   `useSeoMeta` 只能声明**具名 meta 字段**（description / og:* / twitter:* / robots ...），
 *   它无法表达 `<link rel="canonical">` 和 `<script type="application/ld+json">`。
 *   所以这里把两者收敛到一个函数里：
 *     - meta 字段 → 交给 `useSeoMeta`
 *     - canonical + JSON-LD → 交给 useHead 的 `link` / `script`
 *
 * ⚠️ 两个容易踩的坑（已在此处规避，页面侧不需要关心）：
 *
 *   1. `useSeoMeta(getter)` 不会生效。
 *      它在**调用瞬间**就把入参解构了：`const { title, ...meta } = input`。
 *      传 getter 时解构出的是 `undefined`，所有 meta 字段会静默丢失。
 *      → 所以这里传**静态对象**，对象内部的叶子值用 `computed`，
 *        由 unhead 的 VueResolver（`isRef(value) ? toValue(value) : value`）解包。
 *
 *   2. `useSeoMeta` 在调用时才 `head.use(FlatMetaPlugin)`。
 *      若绕过它直接手写 `_flatMeta`，扁平化插件可能尚未注册，meta 会全部丢失。
 *      → 所以这里始终使用 `useSeoMeta` 本身。
 *
 * 页面只调用 `usePageSeo`，不再直接接触 `useHead` / `useSeoMeta`。
 */
import { useHead, useSeoMeta } from '@unhead/vue'
import { computed, toValue, type ComputedRef, type MaybeRefOrGetter } from 'vue'

import {
  DEFAULT_DESCRIPTION,
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  SITE_SLOGAN,
  absoluteUrl,
  assetUrl,
} from '@/config/seo'

/**
 * 标题模板（沿用项目原有的命名规范）：
 *   `{页面名} - 天机学堂 | 黑马程序员旗下IT职业教育`
 * 页面的 title 只写「页面名」，品牌后缀由模板统一补，保证全站格式一致且不重复品牌词。
 */
const TITLE_TEMPLATE = `%s - ${SITE_NAME} | ${SITE_SLOGAN}`

/** robots 指令：允许索引 */
const ROBOTS_INDEX = 'index, follow'
/** robots 指令：登录 / 支付 / 个人中心等受保护页面，不索引、不跟踪、不留快照 */
const ROBOTS_PROTECTED = 'noindex, nofollow, noarchive'
/** robots 指令：搜索结果页，不索引但保留链接抓取 */
const ROBOTS_NOINDEX_FOLLOW = 'noindex, follow'

/** `robots` meta 的取值 */
type RobotsValue = typeof ROBOTS_INDEX | typeof ROBOTS_PROTECTED | typeof ROBOTS_NOINDEX_FOLLOW

/**
 * `googlebot` meta 只接受 Google 文档列举的那几个单值指令
 * （noindex / nofollow 在这里是**非法值**，不能把 robots 的整串搬过来）。
 * 受保护页面额外用 noarchive 禁止 Google 展示缓存快照；
 * 其余情况不输出该标签，避免产生无意义的 meta。
 */
type GooglebotValue = 'noarchive' | undefined

/** 页面索引策略 */
export type PageIndexing =
  | 'index' // 允许索引：首页、课程列表、课程详情等需要被收录的页面
  | 'noindex' // 不索引但跟踪链接：搜索结果页
  | 'protected' // 完全不索引：登录、支付、个人中心、结果页
  | 'dynamic' // 由 dynamicIndex 决定，用于数据未就绪时先 noindex 占位

export interface PageSeoOptions {
  /** 不写品牌后缀的页面名，例如「我的课程」 */
  title?: MaybeRefOrGetter<string | undefined>
  /**
   * 覆盖默认标题模板（默认 `%s - 天机学堂 | 黑马程序员旗下IT职业教育`）。
   *
   * 只在这两种情况才需要：
   *   1. 页面类型的后缀不同，例如课程详情用「天机学堂课程」、问答详情用「天机学堂问答」；
   *   2. 首页这种品牌在前的特殊排版，直接传 `'%s'` 并把完整标题写进 `title`。
   * 其余页面不要传，保持全站统一。
   */
  titleTemplate?: MaybeRefOrGetter<string | undefined>
  /** meta description，建议 120~160 字 */
  description?: MaybeRefOrGetter<string | undefined>
  /**
   * 站内 canonical 路径，例如 `/personal/myCourse`。
   * 传 `'/'` 表示首页；传 `null` 表示该页面不应有 canonical（如 404）。
   */
  canonicalPath?: MaybeRefOrGetter<string | null | undefined>
  /** 索引策略，默认 `index` */
  indexing?: MaybeRefOrGetter<PageIndexing>
  /** `indexing: 'dynamic'` 时生效：true 允许索引，false 降级为 noindex, follow */
  dynamicIndex?: MaybeRefOrGetter<boolean | undefined>
  /** og:type，默认 `website`；内容型页面可用 `article` */
  ogType?: MaybeRefOrGetter<'website' | 'article' | 'profile' | 'book'>
  /** 分享图，可为站内相对路径或绝对 URL */
  ogImage?: MaybeRefOrGetter<string | undefined>
  /** 分享图替代文本 */
  ogImageAlt?: MaybeRefOrGetter<string | undefined>
  /** 结构化数据（JSON-LD），每个元素输出一个 script 标签 */
  jsonLd?: MaybeRefOrGetter<unknown[] | undefined>
}

/** 计算最终的 `robots` 指令 */
function resolveRobots(indexing: PageIndexing, dynamicIndex: boolean | undefined): RobotsValue {
  switch (indexing) {
    case 'protected':
      return ROBOTS_PROTECTED
    case 'noindex':
      return ROBOTS_NOINDEX_FOLLOW
    case 'dynamic':
      // 数据还没到时不索引，避免把空页面收录成低质结果
      return dynamicIndex ? ROBOTS_INDEX : ROBOTS_NOINDEX_FOLLOW
    case 'index':
    default:
      return ROBOTS_INDEX
  }
}

/** 计算最终的 `googlebot` 指令；只有受保护页面需要额外声明，其余返回 undefined 以省略该标签 */
function resolveGooglebot(indexing: PageIndexing): GooglebotValue {
  return indexing === 'protected' ? 'noarchive' : undefined
}

/**
 * 为一个页面声明完整的 SEO。
 *
 * 用法（静态文案）：
 * ```ts
 * usePageSeo({ title: '全部课程', canonicalPath: '/classList' })
 * ```
 *
 * 用法（依赖响应式数据）：
 * ```ts
 * usePageSeo(() => ({
 *   title: course.value?.name ?? '课程详情',
 *   indexing: 'dynamic',
 *   dynamicIndex: Boolean(course.value?.name),
 *   // canonical 必须是真实存在的路由，且不要拼随参数变化的 id
 *   canonicalPath: '/classDetails',
 * }))
 * ```
 */
export function usePageSeo(input: PageSeoOptions | (() => PageSeoOptions)): void {
  const resolved: ComputedRef<PageSeoOptions> = computed(() =>
    typeof input === 'function' ? input() : input,
  )

  // ---- 1. 具名 meta 字段：交给 useSeoMeta ----
  // 传静态对象（不能传 getter），叶子值用 computed 保持响应式
  useSeoMeta({
    title: computed(() => toValue(resolved.value.title) || SITE_NAME),
    titleTemplate: computed(() => toValue(resolved.value.titleTemplate) || TITLE_TEMPLATE),
    description: computed(() => toValue(resolved.value.description) || DEFAULT_DESCRIPTION),
    robots: computed(() =>
      resolveRobots(
        toValue(resolved.value.indexing) ?? 'index',
        toValue(resolved.value.dynamicIndex),
      ),
    ),
    // Google 专属：只有受保护页面输出 noarchive（禁止缓存快照），其余省略该标签
    googlebot: computed(() => resolveGooglebot(toValue(resolved.value.indexing) ?? 'index')),
    ogTitle: computed(() => toValue(resolved.value.title) || SITE_NAME),
    ogDescription: computed(() => toValue(resolved.value.description) || DEFAULT_DESCRIPTION),
    ogType: computed(() => toValue(resolved.value.ogType) ?? 'website'),
    ogSiteName: SITE_NAME,
    ogLocale: 'zh_CN',
    ogUrl: computed(() => {
      const path = toValue(resolved.value.canonicalPath)
      // 返回 undefined 而不是空串：unpackMeta 会跳过 falsy 值，
      // 避免渲染出 <meta property="og:url" content=""> 这种空标签
      return path === null || path === undefined ? undefined : absoluteUrl(path)
    }),
    ogImage: computed(() => assetUrl(toValue(resolved.value.ogImage) || DEFAULT_OG_IMAGE)),
    ogImageAlt: computed(
      () => toValue(resolved.value.ogImageAlt) || toValue(resolved.value.title) || SITE_NAME,
    ),
    twitterCard: 'summary_large_image',
    twitterTitle: computed(() => toValue(resolved.value.title) || SITE_NAME),
    twitterDescription: computed(() => toValue(resolved.value.description) || DEFAULT_DESCRIPTION),
    twitterImage: computed(() => assetUrl(toValue(resolved.value.ogImage) || DEFAULT_OG_IMAGE)),
    twitterImageAlt: computed(
      () => toValue(resolved.value.ogImageAlt) || toValue(resolved.value.title) || SITE_NAME,
    ),
  })

  // ---- 2. canonical + JSON-LD：useSeoMeta 覆盖不到，用 useHead ----
  useHead(() => {
    const seo = resolved.value
    const canonicalPath = toValue(seo.canonicalPath)
    // 404 这类页面不应声明 canonical，避免把不存在的地址标成规范页
    const canonical =
      canonicalPath === null || canonicalPath === undefined ? null : absoluteUrl(canonicalPath)
    const blocks = toValue(seo.jsonLd) ?? []

    return {
      link: canonical ? [{ rel: 'canonical', href: canonical }] : [],
      script: blocks
        .filter((block) => block !== null && block !== undefined)
        .map((block) => ({
          type: 'application/ld+json',
          // 传对象让 unhead 自行序列化，比手动 JSON.stringify 更安全
          textContent: block as Record<string, unknown>,
        })),
    }
  })
}
