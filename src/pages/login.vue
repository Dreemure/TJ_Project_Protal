<script setup lang="ts">
/**
 * 登录外壳（/login）。
 *
 * 已登录用户再进登录页没有意义，直接送回首页。
 * 老项目用 `store.token !== "null"` 做判断，token 实际是空串，条件永远成立
 * （会导致登录页无法打开）；这里改用 `isLogin()`。
 */
import { onBeforeMount } from 'vue'
import { useRouter } from 'vue-router'

import { useUserStore } from '@/stores/user'

const userStore = useUserStore()
const router = useRouter()

onBeforeMount(() => {
  if (userStore.isLogin()) {
    router.push('/main')
  }
})
</script>

<template>
  <div id="login">
    <router-view></router-view>
  </div>
</template>
