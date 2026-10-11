<script setup lang="ts">
/**
 * 通用结果页（迁移自 tj-protal/src/components/result/index.vue）
 *
 * 用于 403 / 404 / 500 / 断网 / 维护等场景：主图 + 标题 + 提示 + 操作区。
 * 操作按钮由默认插槽提供，保持老项目「页面自己放按钮」的用法。
 *
 * 老项目用 vite-svg-loader 的 `?component` 把 svg 当组件渲染；本项目不做 svg 组件化，
 * 统一按 `@/assets/*.svg` 的静态资源地址用 <img> 引入。
 */
import { computed } from 'vue'

import result403 from '@/assets/assets-result-403.svg'
import result404 from '@/assets/assets-result-404.svg'
import result500 from '@/assets/assets-result-500.svg'
import resultIe from '@/assets/assets-result-ie.svg'
import resultMaintenance from '@/assets/assets-result-maintenance.svg'
import resultWifi from '@/assets/assets-result-wifi.svg'

const props = withDefaults(
  defineProps<{
    /**
     * 自定义主图地址。
     * 老项目声明了该参数但模板里从未使用（改不了图）；这里按参数本意作为覆盖项，
     * 传了就用它，没传就按 type 取内置插画。
     */
    bgUrl?: string
    /** 标题，如「404 Not Found」 */
    title?: string
    /** 提示文案 */
    tip?: string
    /** 结果类型：403 | 404 | 500 | ie | wifi | maintenance，未知值回退 403 */
    type?: string
  }>(),
  {
    bgUrl: '',
    title: '',
    tip: '',
    type: '403',
  },
)

/** type → 内置插画（老项目用的是 switch，这里用映射表，取值逻辑一致） */
const imageMap: Record<string, string> = {
  '403': result403,
  '404': result404,
  '500': result500,
  ie: resultIe,
  wifi: resultWifi,
  maintenance: resultMaintenance,
}

const imageUrl = computed(() => props.bgUrl || imageMap[props.type] || result403)
</script>

<template>
  <div class="fx-cl-ct gap-10px text-center">
    <img :src="imageUrl" alt="" class="h-140px w-200px max-md:(h-112px w-160px)" />

    <div v-if="title" class="text-24px ft-wt-500 text-ink max-md:text-18px">{{ title }}</div>
    <div v-if="tip" class="ft-14 ft-cl-des">{{ tip }}</div>

    <slot />
  </div>
</template>
