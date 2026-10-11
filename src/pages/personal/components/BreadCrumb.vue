<script setup lang="ts">
/**
 * 个人中心二级页面面包屑（迁移自 tj-protal/src/pages/personal/components/BreadCrumb.vue）。
 *
 * 老项目直接读 `route.meta.title` / `route.meta.current`，而本项目是文件式路由、
 * 路由表里没有 meta，所以改成三级取值：
 *   1. 页面显式传入的 props；
 *   2. 按 `/personal/xxx` 的最后一段反查 `./seo.ts` 的文案表（title 就是页面名）；
 *   3. 不显示，只留「返回」。
 */
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import type { PersonalSeoEntry } from '../seo'
import { PERSONAL_SEO } from '../seo'

const props = withDefaults(
  defineProps<{
    /** 面包屑前一段文案，默认「个人中心」 */
    title?: string
    /** 当前页文案，默认按路由反查 seo.ts */
    current?: string
  }>(),
  {
    title: '',
    current: '',
  },
)

const route = useRoute()
const router = useRouter()

/** PERSONAL_SEO 的键是文件名（不含 .vue），与 /personal/ 下的路由最后一段一致 */
const SEO_MAP: Record<string, PersonalSeoEntry> = PERSONAL_SEO

const currentName = computed(() => {
  if (props.current) return props.current
  const key = route.path.split('/').filter(Boolean).at(-1) ?? ''
  return SEO_MAP[key]?.title ?? ''
})

/** 个人中心落地页：无历史记录时用它兜底，避免 go(-1) 把用户带出站外 */
const PERSONAL_HOME = '/personal/myClass'

const goBack = (): void => {
  // 老项目无条件 router.go(-1)：用户直接在地址栏打开详情页时会被带到站外/空白页，这里做了兜底
  const state = window.history.state as { back?: string } | null
  if (state?.back) router.back()
  else router.push(PERSONAL_HOME)
}
</script>

<template>
  <div class="marg-bt-20 ft-14">
    <span class="font-bt2 cur-pt" @click="goBack">{{ title || '个人中心' }}</span>
    <span v-if="currentName"> / {{ currentName }}</span>
  </div>
</template>
