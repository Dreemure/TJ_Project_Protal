<script setup lang="ts">
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import { useHead } from '@unhead/vue'
import type { SearchParams, CourseCard } from '@/types/courseSearch'

const route = useRoute()
const searchParams = ref<SearchParams>({
  keyword: '',
  categoryIdLv1: undefined,
  categoryIdLv2: undefined,
  categoryIdLv3: undefined,
  pageNo: 1,
  pageSize: 12,
})
const count = ref<number>(0)
const searchResultData = ref<CourseCard[]>([])


useHead(() => {
  const keyword = searchParams.value.keyword || ''

  // 有搜索结果：标题带关键词，但页面仍然 noindex
  const title = keyword
    ? `“${keyword}”相关课程 - 天机学堂搜索 | 黑马程序员旗下IT职业教育`
    : '全部课程 - 天机学堂 | 黑马程序员旗下IT职业教育'

  const desc = keyword
    ? `天机学堂为你找到${count.value}门与“${keyword}”相关的IT课程，涵盖Java、前端、Python、大数据、人工智能等热门技术，黑马程序员名师授课，实战驱动。`
    : '天机学堂全部课程，涵盖Java、前端、Python、大数据、人工智能等热门技术，黑马程序员名师授课，实战驱动，助力高薪就业。'

  // 搜索结果页统一 noindex, follow：
  // noindex —— 不索引这个参数页，避免重复内容
  // follow  —— 页面里的课程链接仍可被抓取
  return {
    title,
    meta: [
      { name: 'description', content: desc },
      { name: 'robots', content: 'noindex, follow' },
      // 社交分享可选
      { property: 'og:type', content: 'website' },
      { property: 'og:title', content: title },
      { property: 'og:description', content: desc },
      { property: 'og:url', content: 'https://你的域名/search' },
    ],
    // canonical 统一指向不带参数的 /search
    // 避免每个关键词都产生一个重复 URL
    link: [{ rel: 'canonical', href: 'https://你的域名/search' }],
  }
})
</script>

<template>
  <div id="classSearch_Index"></div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
