<script setup lang="ts">
/**
 * 语言切换器。
 *
 * <p>职责只有一件：把"用户选了哪个语言"交给 store 的 `switchLanguage`，
 * 自己**不碰** i18n 实例 —— 切换语言要同步 `<html lang>` / dayjs / PrimeVue 三处副作用，
 * 那些都在 `@/locales` 与 `main.ts` 里集中处理（见 `docs/i18n.md`）。
 * 组件自己改 locale 是这类需求最常见的 bug 来源：页面文字切了、日期和分页器还是旧语言。</p>
 *
 * <p>交互上做了两处防抖：</p>
 * <ul>
 *   <li>切换期间置 `loading`，避免连点导致语言包并发加载；</li>
 *   <li>目标语言与当前相同时直接返回，不发多余请求、也不弹提示。</li>
 * </ul>
 */
import Select from 'primevue/select'
import { computed, ref } from 'vue'

import { useI18n } from '@/locales'
import type { Locale } from '@/locales'
import { useLanguageStore } from '@/stores/language'
import { getToast } from '@/utils/primevue-feedback'

const langStore = useLanguageStore()
const { t } = useI18n()

/** 切换中：语言包是动态 import 的，切过去要等它到 */
const switching = ref(false)

/** Select 需要的 v-model，读写都走 store，避免组件内维护一份副本导致不同步 */
const current = computed<Locale>({
  get: () => langStore.language,
  set: (value: Locale) => {
    void change(value)
  },
})

const change = async (next: Locale): Promise<void> => {
  if (next === langStore.language || switching.value) {
    return
  }
  switching.value = true
  try {
    // 返回值是**实际生效**的语言：语言包加载失败时会回退，所以提示文案要按它来写，
    // 不能想当然地提示「已切换到 next」
    const applied = await langStore.switchLanguage(next)
    const meta = langStore.options.find((it) => it.code === applied)
    getToast()?.add({
      severity: 'success',
      summary: t('language.switched', { language: meta?.label ?? applied }),
      life: 2000,
    })
  } finally {
    switching.value = false
  }
}
</script>

<template>
  <Select
    v-model="current"
    :options="langStore.options"
    option-label="label"
    option-value="code"
    :loading="switching"
    :aria-label="t('language.label')"
    class="w-110px text-13px max-md:w-100px"
  />
</template>

<style scoped>
/**
 * 头部一行的高度是固定的 60px，PrimeVue Select 默认高度（约 40px）会把整行撑变形。
 * 这里只压尺寸与内边距 —— 颜色、圆角、悬浮态仍由主题（Aura）控制，不覆写。
 */
:deep(.p-select) {
  height: 28px;
  align-items: center;
}

:deep(.p-select-label) {
  padding: 0 6px;
  line-height: 28px;
  font-size: 13px;
}

:deep(.p-select-dropdown) {
  width: 24px;
}
</style>
