<script setup lang="ts">
/**
 * 顶部 Banner 轮播（迁移自 tj-protal/src/pages/main/components/Swiper.vue）
 *
 * 老项目用 swiper（autoplay 5s + loop + 可点击分页点）。按迁移规范不引入 swiper 依赖，
 * 这里用「原生 DOM + UnoCSS」实现：多张图叠放做淡入淡出，底部条状指示器可点击切换。
 * 交互对齐老项目——自动播放、循环、手动切换后继续自动播放（老项目 disableOnInteraction: false）。
 */
import { computed, ref, watch } from 'vue'
import { useInterval } from 'vue-hooks-plus'

const props = withDefaults(
  defineProps<{
    /** 图片地址列表 */
    data?: string[]
    /** 自动切换间隔（毫秒），沿用老项目的 5000 */
    interval?: number
  }>(),
  {
    data: () => [],
    interval: 5000,
  },
)

/** 当前展示的下标 */
const activeIndex = ref(0)

const count = computed(() => props.data.length)

/**
 * 自动播放间隔：只有一张图（或没有图）时给 `undefined`，
 * `useInterval` 拿到 `undefined` 就不起定时器，等价老代码 `count <= 1` 的判断；
 * 组件卸载时 hook 会自己清理，不必再手写 onBeforeUnmount。
 */
const autoplayDelay = computed(() => (count.value > 1 ? props.interval : undefined))

const { restart } = useInterval(() => {
  activeIndex.value = (activeIndex.value + 1) % count.value
}, autoplayDelay)

/** 手动切换：重新计时，等价老项目 `disableOnInteraction: false` */
const goTo = (index: number): void => {
  activeIndex.value = index
  restart()
}

// 图片列表变化（切换页面形态、接口数据到达）后回到第一张并重启计时
watch(count, () => {
  activeIndex.value = 0
  restart()
})
</script>

<template>
  <!-- 移动端父容器是纵向 flex，此时不能带 flex-1（flex-basis 0 会把高度压没） -->
  <div
    class="relative h-388px w-full overflow-hidden rounded-8px max-md:h-180px md:(min-w-0 flex-1)"
  >
    <template v-if="count > 0">
      <div
        v-for="(item, index) in data"
        :key="index"
        class="absolute inset-0 transition-opacity duration-500"
        :class="index === activeIndex ? 'opacity-100' : 'pointer-events-none opacity-0'"
      >
        <img :src="item" alt="" class="h-full w-full object-cover" />
      </div>

      <!-- 分页指示器：老项目是白色条状分页点 -->
      <div class="absolute bottom-15px left-1/2 z-2 flex -translate-x-1/2 gap-6px">
        <span
          v-for="(item, index) in data"
          :key="index"
          class="h-5px w-28px cur-pt rounded-4px transition-colors max-md:(h-4px w-18px)"
          :class="index === activeIndex ? 'bg-white' : 'bg-[rgba(255,255,255,0.5)]'"
          @click="goTo(index)"
        />
      </div>
    </template>

    <!-- 没有图片时保留占位高度，避免首屏布局塌陷 -->
    <div v-else class="h-full w-full animate-pulse bg-surface-2" />
  </div>
</template>
