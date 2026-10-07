<script setup lang="ts">
import { useHead } from '@unhead/vue'

useHead({
  title: '个人设置 - 天机学堂 | 黑马程序员旗下IT职业教育',
  meta: [
    {
      name: 'description',
      content:
        '天机学堂个人中心个人设置，修改昵称、头像、性别，管理登录密码、绑定手机与邮箱。',
    },
    { name: 'robots', content: 'noindex, nofollow, noarchive' },
    { name: 'googlebot', content: 'noindex, nofollow' },
  ],
  link: [{ rel: 'canonical', href: 'https://你的域名/personal/mySetting' }],
})
</script>

<template>
  <div id="personal_MySet"></div>
</template>

<style lang="scss" scoped src="./index.scss"></style>
