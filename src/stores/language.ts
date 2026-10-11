import { defineStore } from 'pinia'
import { ref } from 'vue'

//语言类型，后续动态增加
export type Locale = 'zh' | 'ja'

export const useLanguageStore = defineStore(
  'language',
  () => {
    const language = ref<Locale>('zh')

    return { language }
  },
  {
    persist: true,
  },
)
