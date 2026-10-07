<script setup lang="ts">
import { ref } from "vue"
import { useHead } from "@unhead/vue"

const classCategorys = ref([])
const imags = ref([])
const freeClassData = ref([])     // 新课推荐
const goodClassData = ref([])     // 精品好课
const newClassData = ref([])      // 精品新课
const interest = ref({ size: 0 })

useHead({
  title: '天机学堂 - 在线IT职业教育 | 黑马程序员旗下品牌',
  meta: [
    {
      name: 'description',
      content:
        '天机学堂是黑马程序员旗下的在线IT教育平台，专注Java、前端、Python、大数据、人工智能等热门技术培训，实战驱动，名师指导，助力高薪就业。',
    },
    {
      name: 'keywords',
      content:
        '天机学堂,黑马程序员,IT培训,Java培训,前端培训,Python培训,大数据培训,人工智能培训,在线IT教育',
    },
    { name: 'robots', content: 'index, follow' },
    { property: 'og:type', content: 'website' },
    {
      property: 'og:title',
      content: '天机学堂 - 在线IT职业教育 | 黑马程序员旗下品牌',
    },
    {
      property: 'og:description',
      content:
        '专注Java、前端、Python、大数据、人工智能等热门技术培训，实战驱动，名师指导，助力高薪就业。',
    },
    { property: 'og:image', content: 'https://你的域名/og-home.jpg' },
    { property: 'og:url', content: 'https://你的域名/' },
    { property: 'og:site_name', content: '天机学堂' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ],
  link: [{ rel: 'canonical', href: 'https://你的域名/' }],
  script: [
    // Organization：品牌实体
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: '天机学堂',
        alternateName: '黑马程序员天机学堂',
        url: 'https://你的域名',
        logo: 'https://你的域名/logo.png',
        description:
          '天机学堂是黑马程序员旗下的在线IT教育平台，专注Java、前端、Python、大数据、人工智能等热门技术培训。',
        parentOrganization: {
          '@type': 'Organization',
          name: '黑马程序员',
          url: 'https://www.itheima.com',
        },
        sameAs: [
          'https://weibo.com/xxx',
          'https://www.zhihu.com/org/xxx',
        ],
        contactPoint: {
          '@type': 'ContactPoint',
          contactType: 'customer service',
          email: 'service@你的域名',
          availableLanguage: ['Chinese'],
        },
      }),
    },
    // WebSite：站点实体 + 站内搜索
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: '天机学堂',
        url: 'https://你的域名',
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: 'https://你的域名/search?keyword={search_term_string}',
          },
          'query-input': 'required name=search_term_string',
        },
      }),
    },
  ],
})
</script>

<template>
  <div id="main_Index"></div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
