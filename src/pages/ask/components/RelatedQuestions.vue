<script setup lang="ts">
/**
 * 相关问题（迁移自 tj-protal/src/pages/ask/components/RelatedQuestions.vue）
 *
 * 侧栏卡片：顶部「发新问题」按钮 + 写死的相关问题列表（老项目就是静态文案）。
 * 路由换成新路径 /ask，并带上课程 id 与课程名。
 */
import { useRouter } from 'vue-router'

const props = withDefaults(
  defineProps<{
    /** 课程 id（发给提问页定位课程） */
    id?: string
    /** 课程名称 */
    title?: string
  }>(),
  { id: '', title: '' },
)

const router = useRouter()

/** 发新问题 */
const goAsk = (): void => {
  router.push({ path: '/ask', query: { id: props.id, title: props.title } })
}
</script>

<template>
  <div
    class="mt-30px h-fit w-344px rounded-8px bg-white p-30px text-14px leading-24px max-md:(mt-15px w-full)"
  >
    <div class="border-b border-solid border-surface pb-30px text-center">
      <span class="bt bt-round inline-block w-auto px-40px" @click="goAsk">发新问题</span>
    </div>

    <div class="text-20px font-600">相关问题</div>
    <div>
      <p class="my-20px">自学 Java 怎么入门？</p>
      <p class="my-20px">转行学Java，月薪5k到30k，给兄弟们一些个人建议</p>
      <p class="my-20px">大家学习 Java ，是看书学习快，还是看视频学习快呢 ？</p>
      <p class="my-20px">今年32岁女生，刚开始自学 java，给自己一年时间有出路吗？</p>
    </div>
  </div>
</template>
