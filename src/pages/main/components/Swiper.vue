<script setup lang="ts">
/**
 * 顶部 Banner 轮播（迁移自 tj-protal/src/pages/main/components/Swiper.vue）。
 *
 * 老项目用 `swiper`（`autoplay` 5s + `loop` + 可点击分页点）。
 * 按迁移规范 §2 的对照表 **`swiper` → PrimeVue `Carousel`**，这里直接用 PrimeVue 自带的轮播，
 * 不再自己拿 DOM 拼淡入淡出 —— 自动播放、循环、分页点、无障碍（`aria-*`、键盘左右键）
 * 都由组件负责，本项目只做外层尺寸与指示器的视觉对齐。
 *
 * 与老项目的行为对应关系：
 *   - `autoplay`    → `:autoplay-interval`（按图片张数传 `interval` 或 0）；
 *   - `loop: true`  → `:circular`（PrimeVue 在自动播放时本来就会循环，这里显式写出来，语义更清楚）；
 *   - 可点击分页点   → `:show-indicators`（默认就是开的，不必写）；
 *   - `disableOnInteraction: false`（手动切换后继续自动播放）
 *                   → Carousel 的自动播放与手动切换互不打断，无需额外配置。
 *
 * 为什么 `autoplayInterval` 传 0 而不是不传：Carousel 内部就是
 * `allowAutoplay = !!autoplayInterval`，传 0 等价于关掉自动播放 ——
 * 只有一张图时不该原地"轮"自己。
 */
import Carousel from 'primevue/carousel'
import { computed } from 'vue'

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

const count = computed(() => props.data.length)

/** 图片不足两张就没有"轮"的意义，传 0 让 Carousel 关掉自动播放 */
const autoplayInterval = computed(() => (count.value > 1 ? props.interval : 0))
</script>

<template>
  <!-- 移动端父容器是纵向 flex，此时不能带 flex-1（flex-basis 0 会把高度压没） -->
  <div class="relative w-full overflow-hidden rounded-8px md:(min-w-0 flex-1)">
    <Carousel
      v-if="count > 0"
      :value="data"
      :num-visible="1"
      :num-scroll="1"
      :circular="count > 1"
      :autoplay-interval="autoplayInterval"
      :show-navigators="false"
    >
      <!-- #item 插槽每个"可见位"渲染一次；numVisible=1 时即一张图 -->
      <template #item="{ data: img }">
        <img :src="img" alt="" class="h-388px w-full object-cover max-md:h-180px" />
      </template>
    </Carousel>

    <!-- 没有图片时保留占位高度，避免首屏布局塌陷 -->
    <div v-else class="h-388px w-full animate-pulse bg-surface-2 max-md:h-180px" />
  </div>
</template>

<style scoped>
/**
 * 以下都是**第三方组件的内部结构**样式，只能用 `:deep()` 写，无法用 UnoCSS 类名表达
 * （PrimeVue 的 `.p-carousel-*` 是组件自己渲染出来的，不在我们的模板里）：
 *   - 去掉内容区默认内边距，让图片铺满整块 Banner；
 *   - 默认指示器是压在图片上几乎看不见的深色圆点，老项目是白色条状条 —— 这里换成白条
 *     （交互逻辑仍由 Carousel 负责，只换外观）。
 */
:deep(.p-carousel-content-container),
:deep(.p-carousel-content),
:deep(.p-carousel-item) {
  padding: 0;
  height: 100%;
}

:deep(.p-carousel-indicator-list) {
  position: absolute;
  bottom: 15px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2;
  gap: 6px;
}

:deep(.p-carousel-indicator-button) {
  width: 28px;
  height: 5px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.5);
  transition: background 0.3s;
}

:deep(.p-carousel-indicator-active .p-carousel-indicator-button) {
  background: #fff;
}

@media (max-width: 768px) {
  :deep(.p-carousel-indicator-button) {
    width: 18px;
    height: 4px;
  }
}
</style>
