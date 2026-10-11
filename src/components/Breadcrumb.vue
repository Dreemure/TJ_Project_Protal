<script setup lang="ts">
/**
 * 公用面包屑（迁移自 tj-protal/src/components/Breadcrumb.vue）
 *
 * 详情类页面统一使用「首页 / 当前页名称」，只展示到当前页层级；
 * 结构化的 BreadcrumbList JSON-LD 由各页面的 usePageSeo 负责，这里只管视觉。
 */
import { useRouter } from 'vue-router'

withDefaults(
  defineProps<{
    /** 当前页名称（沿用老项目的参数名 data） */
    data?: string
  }>(),
  { data: '一级分类' },
)

const router = useRouter()

/** 老项目跳的是 '/'，本项目首页真实路径是 /main（'/' 会重定向过去） */
const goHome = (): void => {
  router.push('/main')
}
</script>

<template>
  <div class="relative z-9 pt-36px pb-20px text-14px max-md:(pt-16px pb-10px)">
    <span class="font-bt2" @click="goHome">首页</span>
    <span class="px-6px">/</span>
    <span>{{ data }}</span>
  </div>
</template>
