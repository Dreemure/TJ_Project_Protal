import { readFileSync } from 'node:fs'
import { readdir } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'

import { createGenerator, expandVariantGroup } from 'unocss'
import { describe, expect, it } from 'vite-plus/test'

import unoConfig from '../../uno.config'

/**
 * UnoCSS 类名有效性校验。
 *
 * 为什么需要这个测试：
 *   UnoCSS 对**无法识别**的工具类不会报错，只是「不生成任何 CSS」。
 *   于是 `ft-24px`（少写一个短横线、或用了没定义的 shortcut）这类笔误
 *   在页面上表现为「样式莫名不生效」，review 时极难发现。
 *   这里把 src 下所有 `.vue` 的静态 class 属性抽出来逐个校验，
 *   任何一个类名生成不出 CSS 就失败，并给出文件与行号。
 *
 * 只检查静态 `class="..."`；`:class` 里的动态表达式无法静态分析，跳过。
 */

/** 这些是 UnoCSS 的标记类，本身不产生 CSS，属正常情况 */
const MARKER_CLASSES = new Set(['group', 'peer', 'group/name', 'peer/name'])

const SRC_DIR = resolve(import.meta.dirname, '..')

/** 递归收集指定后缀的文件 */
async function collectFiles(dir: string, ext: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true })
  const files: string[] = []

  for (const entry of entries) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...(await collectFiles(full, ext)))
    } else if (entry.name.endsWith(ext)) {
      files.push(full)
    }
  }

  return files
}

/** 从 CSS 文本里抓出所有类选择器名 */
function extractCssClassNames(css: string): string[] {
  return [...css.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1] ?? '')
}

/**
 * 收集项目里**真实定义过**的 CSS 类名。
 *
 * 这些类名不走 UnoCSS（例如 `container`、iconfont 的 `iconfont` / `zhy-*`、
 * 组件 `<style>` 块里的语义类），所以校验时要跳过，否则会误报。
 */
async function collectDefinedCssClasses(): Promise<Set<string>> {
  const defined = new Set<string>()

  // 1. 独立的 .scss / .css 文件：整份内容都是 CSS
  for (const ext of ['.scss', '.css']) {
    for (const file of await collectFiles(SRC_DIR, ext)) {
      for (const name of extractCssClassNames(readFileSync(file, 'utf-8'))) {
        defined.add(name)
      }
    }
  }

  // 2. .vue 文件：只扫 <style> 块，避免把模板里的 class 属性也算进来
  for (const file of await collectFiles(SRC_DIR, '.vue')) {
    const source = readFileSync(file, 'utf-8')
    for (const match of source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
      for (const name of extractCssClassNames(match[1] ?? '')) {
        defined.add(name)
      }
    }
  }

  return defined
}

/**
 * 把 HTML 注释内容替换成等长空白（保留换行），
 * 这样注释掉的模板不会被校验，同时行号仍然准确。
 */
function stripHtmlComments(source: string): string {
  return source.replace(/<!--[\s\S]*?-->/g, (block) => block.replace(/[^\n]/g, ' '))
}

/** 某个 token 在源文件里的行号（用于报错定位） */
function lineOf(source: string, index: number): number {
  return source.slice(0, index).split('\n').length
}

interface BadClass {
  file: string
  line: number
  token: string
}

describe('UnoCSS 类名有效性', () => {
  // 先自检：证明这套校验确实能区分「有效」与「无效」类名。
  // 否则一旦 generator 配置写错（例如配了 safelist），
  // 上面的用例会「因为任何输入都能生成 CSS」而假通过。
  it('校验器自检：有效类名能生成 CSS，无效类名生成不出来', async () => {
    const uno = await createGenerator(unoConfig)

    const valid = await uno.generate('text-24px', { preflights: false })
    expect(valid.css.trim()).not.toBe('')

    const invalid = await uno.generate('ft-24px', { preflights: false })
    expect(invalid.css.trim()).toBe('')
  })

  it('所有静态 class 都能生成 CSS（没有拼错或未定义的类名）', async () => {
    const uno = await createGenerator(unoConfig)

    // 基线：用一个绝不存在的类名跑一次，得到「与输入无关的固定输出」
    // （例如 safelist / preflights 产生的 CSS）。逐个 token 校验时与基线比较，
    // 只有输出严格等于基线才算「这个类名没生成任何样式」。
    const baseline = (
      await uno.generate('__uno_nonexistent_probe__', { preflights: false })
    ).css.trim()
    const files = await collectFiles(SRC_DIR, '.vue')
    // 项目里真实定义过的 CSS 类（container / iconfont / 组件 style 块里的语义类）不走 UnoCSS，跳过
    const definedCssClasses = await collectDefinedCssClasses()

    /** token → 首次出现位置，避免重复校验同一个类名 */
    const seen = new Map<string, { file: string; line: number }>()
    const bad: BadClass[] = []

    // 只匹配静态 class，跳过 :class（避免把 `:class="..."` 的尾巴当成 class）
    const classAttr = /(?<!:)class="([^"]*)"/g

    for (const file of files) {
      // 去掉注释掉的模板，避免把注释里的 class 当成真实用法
      const source = stripHtmlComments(readFileSync(file, 'utf-8'))
      const rel = relative(resolve(SRC_DIR, '..'), file)

      for (const match of source.matchAll(classAttr)) {
        const raw = match[1] ?? ''
        // 展开 `max-md:(a b)` 这类变体分组，得到一个个独立 token
        const expanded = expandVariantGroup(raw)

        for (const token of expanded.split(/\s+/)) {
          const cls = token.trim()
          if (!cls) continue
          // 跳过插值/表达式片段与标记类
          if (/[{}$]/.test(cls)) continue
          if (MARKER_CLASSES.has(cls)) continue
          // PrimeIcons 图标类
          if (/^pi(-|$)/.test(cls)) continue
          // 项目里真实定义过的 CSS 类
          if (definedCssClasses.has(cls)) continue
          if (seen.has(cls)) continue

          seen.set(cls, { file: rel, line: lineOf(source, match.index ?? 0) })

          const { css } = await uno.generate(cls, { preflights: false })
          if (css.trim() === baseline) {
            bad.push({ file: rel, line: lineOf(source, match.index ?? 0), token: cls })
          }
        }
      }
    }

    // 报告所有无效类名，便于一次性修完。
    // 拼成字符串断言（而不是在 if 里 expect.fail）：lint 规则 vitest/no-conditional-expect
    // 不允许条件式断言，而且这样失败时 diff 里能直接看到完整清单。
    const invalidList = bad.map((item) => `${item.file}:${item.line}  →  ${item.token}`).join('\n')

    expect(invalidList).toBe('')
  })
})
