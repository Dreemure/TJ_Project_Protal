import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { FALLBACK_LOCALE, isSupportedLocale, setLocale, SUPPORTED_LOCALES } from '@/locales'
import type { Locale } from '@/locales'

/**
 * 语言偏好。
 *
 * <p><b>为什么语言既在 i18n 实例里、又在 store 里</b>：i18n 实例是"当前生效值"，
 * store 是<b>用户的偏好</b>（要持久化到 localStorage，下次打开还是这个语言）。
 * 两者必须同步，所以约定：<b>只通过下面的 `switchLanguage` 改语言</b>，
 * 它负责同时更新 store 和 i18n —— 不要在任何地方直接改 `i18n.global.locale`
 * 或 `store.language`，否则刷新一次就"变回去"了。</p>
 */
export const useLanguageStore = defineStore(
  'language',
  () => {
    /**
     * 当前语言。
     *
     * <p>类型是 `@/locales` 导出的 `Locale`（`'zh-CN' | 'en-US'`），
     * 而不是以前手写的 `'zh' | 'ja'` —— 后者与实际语言包文件名对不上，
     * 属于"看着像类型安全、其实全是魔法字符串"。</p>
     */
    const language = ref<Locale>(FALLBACK_LOCALE)

    /** 可选项，直接给语言切换器渲染用（含各自的显示名） */
    const options = computed(() => SUPPORTED_LOCALES.map((it) => ({ ...it })))

    /**
     * 切换语言：更新 store + 落盘（persist 自动）+ 切换 i18n 及其全部副作用。
     *
     * <p>返回值是**实际生效**的语言：目标语言不在支持列表里、或语言包加载失败时会回退到兜底语言。
     * 调用方据此决定提示文案，而不是想当然地提示"已切换到 X"。</p>
     */
    const switchLanguage = async (next: Locale): Promise<Locale> => {
      const applied = await setLocale(next)
      language.value = applied
      return applied
    }

    /**
     * 用持久化里读回来的值初始化。
     *
     * <p>为什么需要这一步：localStorage 里的值可能是**旧版本**写的
     * （这个 store 以前存的是 `'zh' | 'ja'`），直接信任它会让 i18n 拿到一个没有语言包的 locale。
     * 这里做一次校验，非法值退回兜底语言。</p>
     */
    const initFrom = async (stored: unknown): Promise<Locale> => {
      const target = isSupportedLocale(stored) ? stored : FALLBACK_LOCALE
      return switchLanguage(target)
    }

    return { language, options, switchLanguage, initFrom }
  },
  {
    persist: true,
  },
)
