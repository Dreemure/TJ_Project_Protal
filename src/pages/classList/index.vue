<script setup lang="ts">
import { ref } from 'vue'
import { useHead } from '@unhead/vue'
import type { CourseCategory, CourseCard, BannerImage } from '@/types/courseList'

const classCategorys = ref<CourseCategory[]>([])
const imags = ref<BannerImage[]>([])
const freeClassData = ref<CourseCard[]>([])
const goodClassData = ref<CourseCard[]>([])
const newClassData = ref<CourseCard[]>([])

useHead({
  title: '全部课程 - 天机学堂 | 黑马程序员旗下IT职业教育',
  meta: [
    {
      name: 'description',
      content:
        '浏览天机学堂全部IT课程，涵盖Java、前端、Python、大数据、人工智能等热门技术，黑马程序员名师授课，实战驱动，助力高薪就业。',
    },
    { name: 'robots', content: 'index, follow' },
    // 社交分享
    { property: 'og:type', content: 'website' },
    { property: 'og:title', content: '全部课程 - 天机学堂' },
    { property: 'og:description', content: '涵盖Java、前端、Python、大数据、人工智能等热门技术课程。' },
    { property: 'og:url', content: 'https://你的域名/course' },
  ],
  link: [
    // canonical 指向自己的路径，不是 /
    { rel: 'canonical', href: 'https://你的域名/course' },
  ],
  // ❌ 去掉 Organization 和 WebSite
  // 这两个是站点级结构化数据，只应出现在首页
  // 如果这个页面需要结构化数据，可以用 ItemList 列出课程
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: '天机学堂课程列表',
        itemListElement: freeClassData.value.slice(0, 20).map((item, i: number) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: `https://你的域名/course/${item.id}`,
          name: item.name,
        })),
      }),
    },
  ],
})
</script>

<template>
  <div id="classList_Index"></div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
