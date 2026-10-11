/**
 * 构建期生成 SEO 基础文件：`/robots.txt` 与 `/sitemap.xml`。
 *
 * 为什么需要这个插件：
 *   1. robots.txt 里的 `Sitemap:` 必须是**绝对地址**，而站点域名来自
 *      `VITE_SITE_URL`（见 src/config/seo.ts），静态文件写不出来。
 *      原先把 robots.txt 放在 `src/assets/`，既不会被 Vite 输出到 dist，
 *      也无法注入域名，等于完全没生效。
 *   2. sitemap.xml 需要与各页 `usePageSeo` 的索引策略保持一致，集中生成更可靠。
 *
 * 行为：
 *   - robots.txt：读取 `src/assets/robots.txt` 模板，把 {{SITE_URL}} 替换成
 *     真实域名；域名未配置时直接删掉 Sitemap 那一行（而不是输出假域名）。
 *   - sitemap.xml：仅收录「可被索引」的公开路由；域名未配置时不生成。
 *   - dev / preview 下通过中间件直接提供这两个文件，无需先构建。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import type { Plugin, ResolvedConfig } from 'vite'

/** robots.txt 模板位置（相对项目根目录） */
const ROBOTS_TEMPLATE = 'src/assets/robots.txt'

/** 模板里的域名占位符 */
const SITE_URL_TOKEN = '{{SITE_URL}}'

export interface SitemapRoute {
  path: string
  changefreq: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never'
  priority: string
}

/**
 * 进入 sitemap 的公开路由。
 *
 * ⚠️ 必须与各页 `usePageSeo` 的 `indexing` 保持一致：只有真正可被索引的页面才放进来。
 * 故意排除：
 *   - `/`            外层壳，已设为 protected（canonical 指向 /main），避免重复内容
 *   - `/classSearch` indexing: 'noindex'（搜索/筛选页，参数会产生重复内容）
 *   - `/ask/askDetails` indexing: 'dynamic'，且内容由 query 决定、无独立可寻址 URL
 *   - `/learning`、`/login`、`/ask`、`/pay/*`、`/personal/*`、`/result/*` 均为 protected
 *
 * `/classDetails` 虽然同样由 `?detailsId=` 驱动，但它是可索引的规范地址，
 * 因此按「单一规范 URL」收录（真正的「一课一 URL」需要独立的动态路由）。
 */
const SITEMAP_ROUTES: SitemapRoute[] = [
  { path: '/main', changefreq: 'daily', priority: '1.0' },
  { path: '/classList', changefreq: 'daily', priority: '0.9' },
  { path: '/classDetails', changefreq: 'weekly', priority: '0.8' },
  { path: '/main/coupon', changefreq: 'weekly', priority: '0.7' },
]

/** 去掉末尾斜杠，得到干净的站点根地址；未配置时返回空串 */
function resolveSiteUrl(config: ResolvedConfig): string {
  const raw = config.env?.VITE_SITE_URL
  if (typeof raw !== 'string') return ''
  return raw.trim().replace(/\/+$/, '')
}

/** 渲染 robots.txt：替换域名占位符；无域名时删掉 Sitemap 行 */
function renderRobots(config: ResolvedConfig): string {
  const siteUrl = resolveSiteUrl(config)
  const templatePath = resolve(config.root, ROBOTS_TEMPLATE)
  let text: string
  try {
    text = readFileSync(templatePath, 'utf-8')
  } catch {
    // 模板缺失时给一个能用的最小实现，而不是让构建产物里没有 robots.txt
    text = ['User-agent: *', 'Allow: /', '', `Sitemap: ${SITE_URL_TOKEN}/sitemap.xml`, ''].join(
      '\n',
    )
  }

  if (siteUrl) {
    return text.replaceAll(SITE_URL_TOKEN, siteUrl)
  }
  // 没有域名：删掉整行 Sitemap（含其上一行的注释）以及未替换的占位符行
  return text
    .split('\n')
    .filter((line) => !line.includes(SITE_URL_TOKEN))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
}

/** 转义 XML 文本节点 */
function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

/** 渲染 sitemap.xml；无域名时返回 null（不生成） */
function renderSitemap(config: ResolvedConfig): string | null {
  const siteUrl = resolveSiteUrl(config)
  if (!siteUrl) return null

  const urls = SITEMAP_ROUTES.map((route) => {
    const loc = escapeXml(`${siteUrl}${route.path}`)
    return [
      '  <url>',
      `    <loc>${loc}</loc>`,
      `    <changefreq>${route.changefreq}</changefreq>`,
      `    <priority>${route.priority}</priority>`,
      '  </url>',
    ].join('\n')
  }).join('\n')

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urls,
    '</urlset>',
    '',
  ].join('\n')
}

export function seoFiles(): Plugin {
  let resolvedConfig: ResolvedConfig

  /** dev/preview 中间件与构建产物共用同一份渲染逻辑 */
  const respond = (url: string | undefined): { body: string; type: string } | null => {
    const path = (url || '').split('?')[0]
    if (path === '/robots.txt') {
      return { body: renderRobots(resolvedConfig), type: 'text/plain; charset=utf-8' }
    }
    if (path === '/sitemap.xml') {
      const sitemap = renderSitemap(resolvedConfig)
      if (sitemap) {
        return { body: sitemap, type: 'application/xml; charset=utf-8' }
      }
    }
    return null
  }

  return {
    name: 'seo-files',

    configResolved(config) {
      resolvedConfig = config
      if (!resolveSiteUrl(config)) {
        config.logger.warn(
          '[seo-files] 未配置 VITE_SITE_URL：robots.txt 将不包含 Sitemap 行，也不会生成 sitemap.xml。' +
            '生产构建请设置该环境变量（参考 .env.example）。',
        )
      }
    },

    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const hit = respond(req.url)
        if (!hit) {
          next()
          return
        }
        res.setHeader('Content-Type', hit.type)
        res.end(hit.body)
      })
    },

    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const hit = respond(req.url)
        if (!hit) {
          next()
          return
        }
        res.setHeader('Content-Type', hit.type)
        res.end(hit.body)
      })
    },

    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: renderRobots(resolvedConfig),
      })
      const sitemap = renderSitemap(resolvedConfig)
      if (sitemap) {
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap })
      }
    },
  }
}
