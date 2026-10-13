<script setup lang="ts">
/**
 * 分类侧栏骨架屏（首页 / 课程列表页左上角那块 `h-388px w-236px` 的白卡）。
 *
 * <p>形状对齐 `@/components/ClassCategory.vue`：一级分类每行 `h-78px`、底部有分割线、
 * 行内是"分类名 + 右侧箭头"，下面一行小字是二级分类。桌面端侧栏固定 388px 高，
 * 骨架也必须撑满同样的高度 —— 否则加载完侧栏会"长高"，把右侧轮播一起挤动。</p>
 *
 * <p>移动端侧栏是"自适应高度 + 每个一级分类一行"，所以行高与数量都要跟着降级。</p>
 */
import Skeleton from 'primevue/skeleton'

withDefaults(
  defineProps<{
    /** 占位行数（桌面端 5 行刚好铺满 388px） */
    rows?: number
  }>(),
  { rows: 5 },
)
</script>

<template>
  <div class="h-full w-full overflow-hidden rounded-8px bg-white">
    <div
      v-for="n in rows"
      :key="n"
      class="flex h-78px flex-col justify-center gap-8px border-b border-solid border-ink-5 px-15px last:border-b-0 max-md:(h-auto gap-6px py-10px)"
    >
      <div class="flex items-center justify-between">
        <!-- 一级分类名 -->
        <Skeleton height="14px" :width="n % 2 === 0 ? '46%' : '58%'" />
        <!-- 右侧箭头 -->
        <Skeleton shape="circle" size="16px" />
      </div>
      <!-- 二级分类（真实组件展示前两个） -->
      <Skeleton height="12px" width="66%" />
    </div>
  </div>
</template>
