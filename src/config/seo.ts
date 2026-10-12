/**
 * 站点 SEO 集中配置。
 *
 * 这里是站点域名、品牌信息的「单一事实来源」，
 * 所有页面的 canonical / og:url / JSON-LD 都必须从这里取绝对地址，
 * 不允许在页面里硬编码域名。
 */

/** 站点名称，出现在各级标题与结构化数据中 */
export const SITE_NAME = '天机学堂'

/** 品牌定位语，用于标题后缀与兜底描述 */
export const SITE_SLOGAN = '黑马程序员旗下IT职业教育'

/** 母品牌（用于结构化数据的 parentOrganization） */
export const PARENT_ORG = {
  name: '黑马程序员',
  url: 'https://www.itheima.com',
} as const

/** 兜底 title：页面未显式提供 title 时使用 */
export const DEFAULT_TITLE = `${SITE_NAME} - 在线IT职业教育 | 黑马程序员旗下品牌`

/** 兜底 description：页面未显式提供 description 时使用 */
export const DEFAULT_DESCRIPTION =
  '天机学堂是黑马程序员旗下的在线IT教育平台，专注Java、前端、Python、大数据、人工智能等热门技术培训，实战驱动，名师指导，助力高薪就业。'

/** 兜底分享图（相对路径，会经 assetUrl 拼成绝对地址） */
export const DEFAULT_OG_IMAGE = '/og-default.jpg'

/** 品牌 Logo（相对路径） */
export const SITE_LOGO = '/logo.png'

/** 客服邮箱 */
export const SITE_CONTACT_EMAIL = 'service@tjxt.com'

/** 站点社交主页，用于实体关联（schema.org sameAs） */
export const SITE_SAME_AS: readonly string[] = []

/**
 * 是否处于浏览器环境。
 * 用 globalThis 取值，避免 SSR / 单测（jsdom 之外）下访问 window 报错。
 */
function hasLocation(): boolean {
  return typeof globalThis.location !== 'undefined'
}

/**
 * 站点根地址。
 *
 * 优先级：
 *   1. 构建期注入的 `VITE_SITE_URL`（生产环境必须配置，例如 https://www.tjxt.com）
 *   2. 运行时页面的 origin（未配置环境变量时的合理兜底，保证 canonical 仍是绝对地址）
 *   3. 空串（非浏览器环境，此时只输出站内相对路径）
 *
 * 注意：这里**不会**回退到任何写死的占位域名。
 * 若生产构建漏配 VITE_SITE_URL，canonical 会退化为相对地址，
 * 属于「明显可发现的问题」，而不是把假域名写进线上页面。
 */
export function getSiteUrl(): string {
  const configured = import.meta.env?.VITE_SITE_URL?.trim()
  if (configured) {
    return configured.replace(/\/+$/, '')
  }
  if (hasLocation()) {
    return globalThis.location.origin.replace(/\/+$/, '')
  }
  return ''
}

/** 把站内路径拼成绝对 URL，供 canonical / og:url / JSON-LD 使用 */
export function absoluteUrl(path = '/'): string {
  const clean = path.startsWith('/') ? path : `/${path}`
  return `${getSiteUrl()}${clean}`
}

/** 把图片等静态资源路径拼成绝对 URL */
export function assetUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path
  }
  return absoluteUrl(path)
}

/** 把数组拼成逗号分隔的 meta 内容，过滤空值 */
export function joinKeywords(...parts: (string | undefined | null)[]): string {
  return parts
    .flatMap((part) => (part ? part.split(',') : []))
    .map((part) => part.trim())
    .filter(Boolean)
    .join(',')
}

/** 去掉 HTML 标签、合并连续空白、去首尾空格，得到可放入 meta 的纯文本 */
export function stripHtml(input: string | undefined | null): string {
  return (input || '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** 按长度截断描述文本（搜索引擎摘要通常显示 120~160 字） */
export function truncate(input: string, max = 150): string {
  const text = (input || '').trim()
  if (text.length <= max) {
    return text
  }
  return `${text.slice(0, max - 1)}…`
}

/** 站点级结构化数据：品牌实体（只应出现在首页） */
export function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    alternateName: `${PARENT_ORG.name}${SITE_NAME}`,
    url: absoluteUrl('/'),
    logo: assetUrl(SITE_LOGO),
    description: DEFAULT_DESCRIPTION,
    parentOrganization: {
      '@type': 'Organization',
      name: PARENT_ORG.name,
      url: PARENT_ORG.url,
    },
    ...(SITE_SAME_AS.length ? { sameAs: [...SITE_SAME_AS] } : {}),
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer service',
      email: SITE_CONTACT_EMAIL,
      availableLanguage: ['Chinese'],
    },
  }
}

/** 站点级结构化数据：WebSite 实体 + 站内搜索（只应出现在首页） */
export function websiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    url: absoluteUrl('/'),
    inLanguage: 'zh-CN',
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        // ⚠️ 查询参数名必须与站内搜索页**实际读取**的一致：搜索页读的是 `key`
        //（见 Header.vue 的 `router.push({ path: '/classSearch', query: { key } })`
        // 与 pages/classSearch 的 `readRouteQuery()`）。
        // 这里曾写成 `keyword=` —— Sitelinks Searchbox 会把用户导到一个**搜不出结果**
        // 的地址（参数对不上，页面按"无关键词"渲染），而这种错误在页面上完全看不出来。
        urlTemplate: `${absoluteUrl('/classSearch')}?key={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  }
}

/** 常见列表页的结构化数据：ItemList */
export function itemListJsonLd(name: string, items: { name?: string; url: string }[], limit = 20) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    numberOfItems: items.length,
    itemListElement: items.slice(0, limit).map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: item.url,
      ...(item.name ? { name: item.name } : {}),
    })),
  }
}

/** 面包屑结构化数据；position 按 schema.org 规定从 1 开始 */
export function breadcrumbJsonLd(items: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  }
}
