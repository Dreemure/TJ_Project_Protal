<script setup lang="ts">
/**
 * 购买流程外壳（/pay/*）。
 *
 * 未登录时回到首页：支付相关页面必须先登录才有意义。
 * 注意老项目这里写的是 `store.token === "null"`（拿字符串比），
 * token 实际是空串，条件永远不成立，等于没有校验；这里改用 `isLogin()`。
 */
import { onBeforeMount } from 'vue'
import { useRouter } from 'vue-router'

import { useUserStore } from '@/stores/user'

const userStore = useUserStore()
const router = useRouter()

onBeforeMount(() => {
  if (!userStore.isLogin()) {
    router.push('/main')
  }
})
</script>

<template>
  <div id="pay">
    <router-view></router-view>
  </div>
</template>
