/// <reference types="vite/client" />
/// <reference types="vite-plugin-vue-layouts/client" />
/// <reference types="vue-router/auto" />
/// <reference types="pinia-plugin-persistedstate" />

/*
 * ⚠️ 上面最后一行 `pinia-plugin-persistedstate` 的引用**不能删**，它是为了绕开
 * 本工具链类型检查器的一个缺陷，而不是"多余的引用"。
 *
 * 现象：`pnpm run type-check` 会在三个 store 里报
 *
 *     src/stores/user.ts(78,5): error TS2353:
 *       Object literal may only specify known properties,
 *       and 'persist' does not exist in type 'DefineSetupStoreOptions<...>'
 *
 * 但这三个错误**是假阳性**。原因是：
 *
 *   1. `persist` 这个选项的类型来自 `pinia-plugin-persistedstate` 的
 *      **模块增强**（`declare module 'pinia' { interface DefineStoreOptionsBase { persist?: ... } }`），
 *      它只有当插件的 `.d.ts` **被纳入类型检查的 program** 时才生效；
 *   2. 本项目的 `node_modules/typescript` 并不是官方实现，而是
 *      **`typescript-native-bridge`**（`typescript` 字段里显示为 `6.0.3-bridge.18.tsgo.7.0.2`）——
 *      类型检查器跑在 **tsgo**（TypeScript 的 Go 移植版）上；
 *   3. 这个 tsgo 版本**不会**因为 `src/main.ts` 里 `import piniaPluginPersistedstate`
 *      就把上面的增强应用上。实测：同一份配置换成官方 `typescript@6.0.3` 跑，
 *      **0 错误**；而 tsgo 版本即使把 `main.ts` 放进 program 也照样报错。
 *
 * 因此这里用**三斜线引用**把插件的类型显式拉进 program。
 * 选它而不是 `import type {} from '...'`：后者会让本文件变成**模块**，
 * 于是下面的 `ImportMetaEnv` / `ImportMeta` 就不再是全局增强，
 * `import.meta.env.VITE_SITE_URL` 的类型会静默失效 —— 这是个更难发现的坑。
 *
 * 什么时候可以删：上游 tsgo 修好模块增强之后。验证方法 —— 删掉本行跑
 * `pnpm run type-check`，若仍是 0 错误，说明修好了。
 *
 * ⚠️ 位置有硬性要求：三斜线指令**必须写在文件首个语句之前**才会被编译器当指令处理，
 * 放到文件末尾（哪怕内容一模一样）就只是一行普通注释，毫无作用 ——
 * 这里曾经在尾部也复制了一份，属于"看着有、其实没有"的假保险，已删除；
 * 上面第 4 行那一份才是生效的。要改动请只动上面那份。
 */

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
  /**
   * 接口网关地址的**构建期覆盖**，用于容器化部署（见 `docker/Dockerfile`）。
   *
   * <p><b>不设置时行为与改动前完全一致</b> —— `getApiHost()` 仍然走
   * `src/config/proxy.ts` 里那张按 `MODE` 索引的表。只有显式传入非空值时才覆盖，
   * 所以本地开发、现有 CI、原有部署都不受影响。</p>
   *
   * <p>用途：那张表里的生产地址是写死的域名，而容器部署要指向 compose 里的网关
   * （宿主端口 10010）。给一个环境变量出口，比为部署改源码安全得多。</p>
   *
   * <p>⚠️ 这是**构建期**变量：它被 Vite 内联进产物，改它必须重新构建镜像，
   * 运行时改环境变量是无效的。</p>
   */
  readonly VITE_API_HOST?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
