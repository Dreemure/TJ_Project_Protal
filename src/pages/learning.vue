<script setup lang="ts">
/**
 * 学习外壳（/learning）。
 *
 * 未登录时去登录页：学习页需要用户身份才能取学习进度。
 * 老项目用 `store.token === "null"` 做判断，token 实际是空串，条件永远不成立；
 * 这里改用 `isLogin()`。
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
  <div id="learning">
    <router-view></router-view>
  </div>
</template>
