<script setup lang="ts">
/**
 * 问答外壳（/ask/*）。
 *
 * 未登录时去登录页（发布问题必须登录）。
 * 老项目用 `store.token === "null"` 做判断，token 实际是空串，条件永远不成立；
 * 这里改用 `isLogin()` 让校验真正生效。
 */
import { onBeforeMount } from 'vue'
import { useRouter } from 'vue-router'

import { useUserStore } from '@/stores/user'

const userStore = useUserStore()
const router = useRouter()

onBeforeMount(() => {
  if (!userStore.isLogin()) {
    router.push('/login')
  }
})
</script>

<template>
  <div id="ask">
    <router-view></router-view>
  </div>
</template>
