<script setup lang="ts">
import { useHead } from '@unhead/vue'
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import type { AskInfo, AnswerItem } from '@/types/askDetail'

const route = useRoute()
const askInfo = ref<AskInfo | null>(null)
const questionData = ref<AnswerItem[]>([])
const count = ref<number>(0)

useHead(() => {
  // 数据未加载时，先不要索引空页面
  // 此时还没有问题标题和描述，索引空页面会产生低质收录
  if (!askInfo.value) {
    return {
      title: '问题详情 - 天机学堂问答 | 黑马程序员旗下IT职业教育',
      meta: [{ name: 'robots', content: 'noindex, follow' }],
    }
  }

  // 问题标题，兜底为“问题详情”
  const title = askInfo.value.title || '问题详情'

  // 问题描述：去掉 HTML 标签、合并连续空白、去首尾空格
  const rawDesc = (askInfo.value.description || '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim()

  // meta description 截取前 140 字，避免过长
  const desc = rawDesc.slice(0, 140)

  // 建议用干净 URL：/ask/:id，不要用 query 参数
  // 这里用问题 id 拼出规范地址，canonical 和 og:url 都会用它
  const url = `https://你的域名/ask/${askInfo.value.id}`

  // 有回答或描述足够长才允许索引，避免低质页面被收录
  // askInfo.value.id 存在是前提；questionData 是当前加载的回答列表
  // rawDesc.length > 50 表示描述本身有一定信息量
  const shouldIndex =
    askInfo.value.id &&
    (questionData.value.length > 0 || rawDesc.length > 50)

  // QAPage 结构化数据：告诉搜索引擎这是一个问答页面
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'QAPage',
    // mainEntity 是页面核心实体，类型为 Question
    mainEntity: {
      '@type': 'Question',
      name: title,                         // 问题标题
      text: askInfo.value.description || '', // 问题正文
      answerCount: count.value,            // 回答总数（来自 count，不是当前列表长度）
      dateCreated: askInfo.value.createTime, // 提问时间
      // 提问者：有用户名就用，否则标为匿名用户
      author: askInfo.value.userName
        ? { '@type': 'Person', name: askInfo.value.userName }
        : { '@type': 'Person', name: '匿名用户' },
      // suggestedAnswer：建议答案列表，取前 10 条避免 JSON-LD 过大
      suggestedAnswer: questionData.value.slice(0, 10).map((item) => ({
        '@type': 'Answer',
        text: item.content,                // 回答内容
        dateCreated: item.createTime,      // 回答时间
        upvoteCount: item.likedTimes || 0, // 点赞数
        // 回答者：有用户名就用，否则匿名
        author: item.userName
          ? { '@type': 'Person', name: item.userName }
          : { '@type': 'Person', name: '匿名用户' },
      })),
    },
  }

  return {
    // 标题格式：问题标题 - 品牌问答 | 品牌定位
    title: `${title} - 天机学堂问答 | 黑马程序员旗下IT职业教育`,
    meta: [
      {
        name: 'description',
        // 问题描述 + 品牌介绍，品牌介绍部分固定
        content: `${desc}。天机学堂是黑马程序员旗下的在线IT教育平台，问答社区覆盖Java、前端、Python、大数据、人工智能等热门技术，实战驱动，名师指导。`,
      },
      {
        name: 'keywords',
        // 动态关键词：问题标题 + 固定词
        content: `${title},IT问答,天机学堂,黑马程序员,Java,前端,Python`,
      },
      {
        name: 'robots',
        // 根据 shouldIndex 动态决定是否允许索引
        content: shouldIndex ? 'index, follow' : 'noindex, follow',
      },
      // 社交分享标签（og 系列），og:type 用 article 因为这是内容页
      { property: 'og:title', content: title },
      { property: 'og:description', content: desc },
      { property: 'og:type', content: 'article' },
      { property: 'og:url', content: url },
    ],
    // 规范网址
    link: [{ rel: 'canonical', href: url }],
    script: [
      {
        type: 'application/ld+json',
        // 输出 QAPage JSON-LD
        innerHTML: JSON.stringify(jsonLd),
      },
    ],
  }
})
</script>

<template>
  <div id="ask_askDetails"></div>
</template>

<style lang="scss" scoped src="./index.scss">
</style>
