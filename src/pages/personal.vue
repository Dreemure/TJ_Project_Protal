<script setup lang="ts">
/**
 * 个人中心外壳（老项目 personal/index.vue + components/LeftNav.vue 的组合）。
 *
 * 结构：左侧导航 + 右侧子路由（12 个页面各自的 `<router-view>`）。
 * 老项目这里是 `min-width: 1220px` 的两栏固定布局，迁移后：
 *   - 外层用全局 `.container`（响应式页宽）+ `.page-wrap`（上下留白）；
 *   - md 以下两栏改上下排布，导航自身在窄屏变成顶部横向滚动条（见 LeftNav.vue）。
 *
 * SEO：按 docs/migration-conventions.md 第 6 节，路由外壳不声明 SEO，
 * 由 src/pages/personal/*.vue 各自调用 usePageSeo。
 */
import LeftNav from './personal/components/LeftNav.vue'
</script>

<template>
  <div id="personal">
    <div class="page-wrap">
      <div class="container">
        <div class="flex items-start justify-between max-md:(flex-col gap-12px)">
          <LeftNav />
          <!-- min-w-0：flex 子项默认 min-width:auto，窄屏下会被内部宽表格撑破 -->
          <div class="min-w-0 flex-1 md:ml-20px"><router-view /></div>
        </div>
      </div>
    </div>
  </div>
</template>
