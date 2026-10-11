<script setup lang="ts">
/**
 * 发布成功页（迁移自 tj-protal/src/pages/result/success/index.vue）
 *
 * 老项目这页也是空壳：一个成功图标 + 「发布成功」+ 一行提示 + 一个
 * `$router.go(-2)` 的「查看我的课程」按钮（历史栈不足时点了没反应）。
 * 这里用已迁移的 `@/components/Result.vue` 完整实现，并把「下一步入口」补全：
 *   - 查看我的课程 → /personal/myClass（取代不稳定的 go(-2)）
 *   - 去课程列表   → /classList
 *   - 返回首页     → /main
 * 成功插图沿用老项目 `@/assets/icon_success.svg`（本项目不做 svg 组件化，按静态资源引入）。
 */
import { useRouter } from 'vue-router'

import iconSuccess from '@/assets/icon_success.svg'
import Result from '@/components/Result.vue'
import { usePageSeo } from '@/composables/usePageSeo'

const router = useRouter()

/** 查看我的课程 */
const goMyClass = (): void => {
  router.push('/personal/myClass')
}

/** 去课程列表 */
const goClassList = (): void => {
  router.push('/classList')
}

/** 返回首页 */
const goHome = (): void => {
  router.push('/main')
}

// 发布结果页属于受保护页面：不索引、不跟踪、不留快照
usePageSeo({
  title: '发布成功',
  description:
    '问题发布成功，请耐心等待热心同学解答。天机学堂问答社区覆盖Java、前端、Python、大数据、人工智能等热门技术。',
  // canonical 指向结果页真实路由（旧值 /ask/success 并非本页地址）
  canonicalPath: '/result/success',
  indexing: 'protected',
})
</script>

<template>
  <div class="container">
    <div class="my-30px rounded-8px bg-white px-16px py-40px text-center md:py-60px">
      <Result
        :bg-url="iconSuccess"
        title="发布成功"
        tip="请耐心等待，肯定会有很多热心的同学回答你的问题。"
      >
        <div class="mt-10px flex flex-wrap items-center justify-center gap-12px">
          <div class="bt h-36px w-122px text-14px leading-36px" @click="goMyClass">
            查看我的课程
          </div>
          <div class="bt bt-grey1 h-36px w-122px text-14px leading-36px" @click="goClassList">
            去课程列表
          </div>
          <div class="bt bt-grey1 h-36px w-122px text-14px leading-36px" @click="goHome">
            返回首页
          </div>
        </div>
      </Result>
    </div>
  </div>
</template>
