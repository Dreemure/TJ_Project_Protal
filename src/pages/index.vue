<script setup lang="ts">
import { useHead } from '@unhead/vue'

useHead({
  title: '天机学堂 - 在线IT职业教育 | 黑马程序员旗下品牌',
  meta: [
    {
      name: 'description',
      content:
        '天机学堂是黑马程序员旗下的在线IT教育平台，专注Java、前端、Python、大数据、人工智能等热门技术培训，实战驱动，名师指导，助力高薪就业。',
    },
  ],
})
</script>

<template>
  <div id="index">
    <header></header>

    <main>
      <router-view></router-view>
    </main>

    <footer></footer>
  </div>
</template>

<style lang="scss" scoped></style>
