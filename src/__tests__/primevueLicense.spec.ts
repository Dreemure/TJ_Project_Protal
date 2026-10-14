import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { assert, describe, it } from 'vite-plus/test'

/**
 * 盯住 PrimeVue 的许可 key，不让它悄悄失效。
 *
 * <h3>为什么需要这个测试</h3>
 * `main.ts` 里给 PrimeVue 传了一把 base64 的许可 key。校验不通过时，
 * PrimeVue 会在**右下角注入一个红色角标**「Invalid PrimeUI License」——
 * 它藏在 closed shadow root 里、`z-index` 是 2147483647，页面上很难注意到，
 * **不会报错、不会让任何构建或测试变红**。
 *
 * 这个坑真实发生过，而且代价很大：
 * key 的签名是对 payload 里 `"product":"primeui"`（**小写**）算的，
 * 而仓库里提交的那份写的是 `"PrimeUI"`（大写）—— 于是签名对不上、角标常驻。
 * 有人把大小写改对之后，因为看着像"对一串 base64 的莫名改动"，
 * 被当成误改给还原了（我干的），角标就又回来了。
 * 光看 diff 根本判断不出哪一版才是对的 —— **只有真跑一次校验才知道**。
 *
 * <p>所以这里不比对字符串字面量，而是直接调用 PrimeVue 自己的
 * `@primeui/license-manager` 做一次真实验证。这样无论将来是谁、
 * 出于什么理由改了那个 payload，只要签名对不上就会立刻红。</p>
 */
const LICENSE_MANAGER_GLOB = '@primeui+license-manager@'

/** 解析许可管理器（它是 @primevue/core 的传递依赖，pnpm 严格布局下根目录解析不到） */
function resolveLicenseManager(): string | null {
  const pnpmDir = join(process.cwd(), 'node_modules', '.pnpm')
  let entries: string[]
  try {
    entries = readdirSync(pnpmDir)
  } catch {
    return null
  }
  const dir = entries.find((d) => d.startsWith(LICENSE_MANAGER_GLOB))
  if (!dir) return null
  return join(pnpmDir, dir, 'node_modules', '@primeui', 'license-manager', 'dist', 'index.mjs')
}

/** 从 main.ts 里抠出许可 key */
function readLicenseFromMainTs(): string | null {
  const src = readFileSync(join(process.cwd(), 'src', 'main.ts'), 'utf8')
  const m = /license:\s*\n?\s*'([^']+)'/.exec(src)
  // 用 ?? 而不是三元：正则的捕获组在 TS 里是 string | undefined
  return m?.[1] ?? null
}

describe('PrimeVue 许可', () => {
  it('main.ts 里配了 license', () => {
    const token = readLicenseFromMainTs()
    // 用 assert 而不是 expect(x, msg)：本项目的 lint 规则 vitest(valid-expect)
    // 不允许 expect 带第二个参数
    assert.ok(
      token,
      'main.ts 的 PrimeVue 配置里没有 license 字段 —— 页面右下角会出现"Invalid PrimeUI License"角标',
    )
    // 形态：base64url 的 payload + '.' + 签名，两段
    assert.strictEqual(token.split('.').length, 2, '许可 key 应该是「payload.签名」两段')
  })

  it('许可能通过 PrimeVue 自己的校验（签名 / 有效期 / 产品）', async () => {
    const entry = resolveLicenseManager()
    if (!entry) {
      // 依赖布局变了就跳过，而不是假失败 —— 但要让跳过这件事在输出里看得见
      console.warn(`跳过：找不到 ${LICENSE_MANAGER_GLOB}（node_modules/.pnpm 布局可能变了）`)
      return
    }

    const { registerLicense, verifyLicense } = (await import(pathToFileURL(entry).href)) as {
      registerLicense: (m: Record<string, string>) => void
      verifyLicense: (
        name: string,
        opts: { releaseDate: string },
      ) => Promise<{ valid: boolean; status: string; message: string }>
    }

    const token = readLicenseFromMainTs()
    assert.ok(token, '没有 license 字段')

    registerLicense({ primeui: token })
    // 与运行时同一个 releaseDate（@primevue/core 里的 RELEASE_DATE）
    const result = await verifyLicense('primeui', { releaseDate: '2026-08-13' })

    assert.ok(
      result.valid,
      `许可校验未通过：status=${result.status}，message=${result.message}。` +
        '页面右下角会出现"Invalid PrimeUI License"角标（它藏在 shadow root 里，很容易被忽略）。' +
        '⚠️ 不要去"修" payload 里的字符串字面量 —— 签名是对**原始字节**算的，' +
        '改一个字母就会让签名失效；正确做法是换一把新的 key。',
    )
  })
})
