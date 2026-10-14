<script setup lang="ts">
/**
 * 全局布局：头部 + 内容 + 底部。
 *
 * 注意 `min-w-[100vh]` 是老项目抄过来的笔误（宽度用 vh 单位），
 * 已改为 `min-h-screen`，保证内容不足时底部也贴在视口下方。
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import Footer from '@/components/Footer.vue'
import Header from '@/components/Header.vue'

/**
 * **沉浸式全屏页**：这些路由不渲染页脚。
 *
 * <h3>为什么需要这个白名单</h3>
 * 老项目里这些页面是**不带 Layout** 的独立全屏页（路由上直接挂组件，没有 Header/Footer），
 * 所以它们的高度契约就是"整屏"。迁到全局布局之后它们被套上了 Header **和 Footer**，
 * 而页面自己仍然按 `calc(100vh - header)` 排版，于是：
 *
 * <pre>
 *   header 60 + 内容 840 + footer 180 = 1080  &gt;  视口 900
 * </pre>
 *
 * 后果是一滚就散：`/learning` 往下滚 180px 会露出整块**白色页脚**，
 * 同时播放器被顶上去、顶部「返回」栏被吸顶的 header 盖住
 * （实测 `scrollY=180` 时 root 的 top 变成 **-120**）——
 * 对"边看视频边滚动"的人来说就是布局坏掉的样子。
 *
 * 隐藏页脚后页面高度正好等于视口（60 + 840 = 900），**一像素都不滚动**，
 * 这才是这些页面本来要的全屏沉浸感。
 *
 * ⚠️ 新增全屏页时记得加到这里；反之某个页面如果开始需要页脚
 * （例如加了推荐位），就应该把它从这里删掉，并改掉它自己的高度契约。
 */
const IMMERSIVE_ROUTES = ['/learning']

const route = useRoute()

/** 当前路由是否属于沉浸式全屏页（含其子路径） */
const immersive = computed(() =>
  IMMERSIVE_ROUTES.some((base) => route.path === base || route.path.startsWith(`${base}/`)),
)
</script>

<template>
  <div id="layouts" class="flex min-h-screen flex-col">
    <Header />
    <router-view class="flex-1" />
    <Footer v-if="!immersive" />
  </div>
</template>
