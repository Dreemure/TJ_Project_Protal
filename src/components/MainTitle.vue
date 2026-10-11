<script setup lang="ts">
/**
 * 区块标题（迁移自 tj-protal/src/components/MainTitle.vue）
 *
 * 左侧标题 + 右侧「更多」入口，用于首页与课程列表页的模块头。
 */
import { useRouter } from 'vue-router'

const props = withDefaults(
  defineProps<{
    /** 标题文案 */
    title?: string
    /** 是否展示「更多」入口（老项目声明了该参数但模板里没用，这里按语义补上，默认开启） */
    more?: boolean
    /** 「更多」跳转地址 */
    moreUrl?: string
  }>(),
  {
    title: '课程标题',
    more: true,
    // 老项目默认 '/search/index'，本项目搜索页路径是 /classSearch
    moreUrl: '/classSearch',
  },
)

const router = useRouter()

const goMore = (): void => {
  router.push(props.moreUrl)
}
</script>

<template>
  <div class="fx-al-ct text-23px text-ink max-md:text-18px">
    <div class="marg-rt-10">{{ title }}</div>
    <div v-if="more" class="fx-al-ct cur-pt ft-14 ft-cl-des font-bt1" @click="goMore">
      更多
      <i class="iconfont zhy-btn_more text-24px" />
    </div>
  </div>
</template>
