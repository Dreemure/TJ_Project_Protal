<script setup lang="ts">
/**
 * 全局布局：头部 + 内容 + 底部。
 *
 * 注意 `min-w-[100vh]` 是老项目抄过来的笔误（宽度用 vh 单位），
 * 已改为 `min-h-screen`，保证内容不足时底部也贴在视口下方。
 */
import Footer from '@/components/Footer.vue'
import Header from '@/components/Header.vue'
</script>

<template>
  <div id="layouts" class="flex min-h-screen flex-col">
    <Header />
    <router-view class="flex-1" />
    <Footer />
  </div>
</template>
