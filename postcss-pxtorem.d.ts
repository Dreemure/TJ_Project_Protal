/**
 * `postcss-pxtorem` 与 `postcss-import` 都没有自带类型声明，
 * 这里补最小声明，否则 `postcss.config.ts` 会报 TS7016（隐式 any）。
 *
 * 只声明本项目实际用到的选项，够用即可。
 */
declare module 'postcss-pxtorem' {
  import type { PluginCreator } from 'postcss'

  interface PxToRemOptions {
    /** 根字号基准值，例如 16 表示 16px = 1rem */
    rootValue?: number | ((input: { file?: string }) => number)
    /** 单位换算比例 */
    unitPrecision?: number
    /** 需要转换的属性，`['*']` 表示全部 */
    propList?: string[]
    /** 需要保留为 px 的选择器 */
    selectorBlackList?: (string | RegExp)[]
    /** 小于该值的 px 不转换 */
    minPixelValue?: number
    /** 是否允许在媒体查询里转换 */
    mediaQuery?: boolean
    /** 需要忽略的文件 */
    exclude?: string | RegExp | ((file: string) => boolean)
    /** 需要忽略的目录 */
    excludeFiles?: (string | RegExp)[]
  }

  const pxtorem: PluginCreator<PxToRemOptions>
  export default pxtorem
}

declare module 'postcss-import' {
  import type { PluginCreator } from 'postcss'

  interface PostcssImportOptions {
    /** 解析 @import 时的查找根目录 */
    path?: string | string[]
    /** 是否处理 node_modules 里的包 */
    resolve?: (id: string, basedir: string) => string | Promise<string>
    /** 是否加载 source map */
    load?: (filename: string) => string | Promise<string>
  }

  const postcssImport: PluginCreator<PostcssImportOptions>
  export default postcssImport
}
