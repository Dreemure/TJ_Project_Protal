/// <reference types="vite/client" />
/// <reference types="vite-plugin-vue-layouts/client" />
/// <reference types="vue-router/auto" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  // 用 Record<string, unknown> 而不是 {}：`{}` 会被 lint 规则
  // typescript/no-empty-object-type 判为错误，语义上也更明确。
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>
  export default component
}

/**
 * 项目自定义的环境变量。
 * 所有 SEO 相关地址都从 `VITE_SITE_URL` 推导，不要硬编码域名。
 */
interface ImportMetaEnv {
  /**
   * 站点根地址（含协议，不要以 `/` 结尾），例如 `https://www.tjxt.com`。
   *
   * 生产构建必须配置，否则 canonical / og:url / JSON-LD 会退化为
   * 运行时的 `location.origin`。
   */
  readonly VITE_SITE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
