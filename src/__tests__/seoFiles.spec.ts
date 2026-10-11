/**
 * seo-files 构建插件的产出验证。
 *
 * 直接调用插件的 `configResolved` / `generateBundle` 钩子，断言
 * `/robots.txt` 与 `/sitemap.xml` 的实际内容，包括「未配置域名」时的降级行为。
 *
 * 之所以单独测钩子而不跑整包构建：整包构建目前被一个与本功能无关的既有问题挡住
 * —— `src/pages/layouts/index.vue` 引用了尚不存在的 `@/components/{Header,Footer}.vue`。
 */
import type { ResolvedConfig } from 'vite'
import { describe, expect, it } from 'vite-plus/test'

import { seoFiles } from '../../scripts/vite-plugin-seo-files'

interface EmittedAsset {
  type: string
  fileName?: string
  source?: string | Uint8Array
}

type ConfigResolvedHook = (config: ResolvedConfig) => void
type GenerateBundleHook = (this: { emitFile: (asset: EmittedAsset) => void }) => void

function fakeConfig(siteUrl?: string): ResolvedConfig {
  return {
    root: process.cwd(),
    env: siteUrl ? { VITE_SITE_URL: siteUrl } : {},
    logger: { warn: () => {}, info: () => {}, error: () => {} },
  } as unknown as ResolvedConfig
}

/** 跑一遍插件钩子，返回 emitFile 出来的资源：文件名 → 内容 */
function runPlugin(siteUrl?: string): Record<string, string> {
  const plugin = seoFiles()
  const configResolved = plugin.configResolved as unknown as ConfigResolvedHook
  const generateBundle = plugin.generateBundle as unknown as GenerateBundleHook

  configResolved.call(plugin, fakeConfig(siteUrl))

  const files: Record<string, string> = {}
  generateBundle.call({
    emitFile: (asset) => {
      if (asset.fileName) {
        files[asset.fileName] = String(asset.source)
      }
    },
  })
  return files
}

describe('seo-files 插件产出', () => {
  it('配置了域名时：robots.txt 的 Sitemap 用绝对地址，并生成 sitemap.xml', () => {
    const files = runPlugin('https://www.tjxt.com')

    expect(Object.keys(files).sort()).toEqual(['robots.txt', 'sitemap.xml'])
    expect(files['robots.txt']).toContain('Sitemap: https://www.tjxt.com/sitemap.xml')
    expect(files['robots.txt']).not.toContain('{{SITE_URL}}')

    // 受保护区域必须被 disallow，且不能把需要 follow 的搜索页误伤
    expect(files['robots.txt']).toContain('Disallow: /pay/')
    expect(files['robots.txt']).toContain('Disallow: /personal/')
    expect(files['robots.txt']).not.toContain('Disallow: /classSearch')

    const sitemap = files['sitemap.xml']
    expect(sitemap).toContain('<loc>https://www.tjxt.com/main</loc>')
    expect(sitemap).toContain('<loc>https://www.tjxt.com/classList</loc>')
    // 不可收录的地址不能进 sitemap
    expect(sitemap).not.toContain('/personal/')
    expect(sitemap).not.toContain('/classSearch')
    expect(sitemap).not.toContain('/login')
  })

  it('未配置域名时：不输出假域名，且不生成 sitemap.xml', () => {
    const files = runPlugin(undefined)

    expect(Object.keys(files)).toEqual(['robots.txt'])
    expect(files['robots.txt']).not.toContain('Sitemap:')
    expect(files['robots.txt']).not.toContain('{{SITE_URL}}')
    // 抓取规则不依赖域名，仍须保留
    expect(files['robots.txt']).toContain('User-agent: *')
    expect(files['robots.txt']).toContain('Disallow: /pay/')
  })

  it('域名末尾斜杠会被规整，不会拼出双斜杠', () => {
    const files = runPlugin('https://www.tjxt.com/')
    expect(files['robots.txt']).toContain('Sitemap: https://www.tjxt.com/sitemap.xml')
    expect(files['sitemap.xml']).not.toContain('com//')
  })
})
