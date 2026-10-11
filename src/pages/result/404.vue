<script setup lang="ts">
/**
 * 404 页面（迁移自 tj-protal/src/pages/result/404/index.vue）
 *
 * 老项目这页只有标题 + 一个「返回首页」按钮（532B 的空壳）。这里用已迁移的
 * `@/components/Result.vue` 完整实现，并补上「去课程列表」这个更有用的下一步入口：
 * 用户拿到 404 后大概率是想找课程，而不是只回首页。
 */
import { useRouter } from 'vue-router'

import Result from '@/components/Result.vue'
import { usePageSeo } from '@/composables/usePageSeo'

const router = useRouter()

/** 返回首页 */
const goHome = (): void => {
  router.push('/main')
}

/** 去课程列表 */
const goClassList = (): void => {
  router.push('/classList')
}

// 404 属于受保护页面：不索引、不跟踪、不留快照
// 同时不声明 canonical，避免把不存在页面标成规范页
usePageSeo({
  title: '页面不存在',
  description:
    '抱歉，您访问的页面不存在。返回天机学堂首页，继续浏览Java、前端、Python、大数据、人工智能等热门IT课程。',
  canonicalPath: null,
  indexing: 'protected',
})
</script>

<template>
  <div class="container">
    <div class="my-30px rounded-8px bg-white px-16px py-40px text-center md:py-60px">
      <Result title="404 Not Found" tip="抱歉，您访问的页面不存在" type="404">
        <div class="mt-10px flex flex-wrap items-center justify-center gap-12px">
          <div class="bt h-40px w-122px text-14px leading-40px" @click="goHome">返回首页</div>
          <div class="bt bt-grey1 h-40px w-122px text-14px leading-40px" @click="goClassList">
            去课程列表
          </div>
        </div>
      </Result>
    </div>
  </div>
</template>
