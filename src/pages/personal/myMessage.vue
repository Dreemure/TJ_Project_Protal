<script setup lang="ts">
import { useHead } from '@unhead/vue'

useHead({
  title: '消息中心 - 天机学堂 | 黑马程序员旗下IT职业教育',
  meta: [
    {
      name: 'description',
      content:
        '天机学堂个人中心消息中心，查看系统通知、问答回复、点赞提醒与课程消息。',
    },
    { name: 'robots', content: 'noindex, nofollow, noarchive' },
    { name: 'googlebot', content: 'noindex, nofollow' },
  ],
  link: [{ rel: 'canonical', href: 'https://你的域名/personal/message' }],
})
</script>

<template>
  <div id="personal_MyMessage"></div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
