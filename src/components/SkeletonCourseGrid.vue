<script setup lang="ts">
/**
 * 课程卡片栅格骨架屏。
 *
 * <h3>为什么形状要和真实卡片"像素对齐"</h3>
 * <p>骨架屏的价值全在"加载完不跳动"（CLS）。如果骨架的高度 / 栅格列数与真实内容差一档，
 * 数据到达的瞬间整页会往下弹一下 —— 那比直接白屏更糟，因为用户的视线已经落在内容上了。
 * 所以这里的尺寸刻意照着 `@/components/ClassCards.vue` 抄：
 * 封面 `h-160px`（移动端 `h-180px`）、卡片 `rounded-8px` + `border-ink-5`、
 * 栅格同样是 **4 → 2 → 1** 三档（见 docs/mobile-adaptation.md 第 2 节）。</p>
 *
 * <h3>为什么用 PrimeVue Skeleton</h3>
 * <p>项目里已有一套 `animate-pulse bg-surface-2` 的手写占位块，但形状是"一整块"，
 * 与真实卡片里的"方形封面 + 三行文字"不匹配。PrimeVue `Skeleton` 自带
 * 圆角、背景色与动画，且跟主题（Aura + 本项目的 CSS 变量）一致 ——
 * 用它拼出真实的行结构，比再写一套 CSS 动画更省且更统一。</p>
 */
import Skeleton from 'primevue/skeleton'

withDefaults(
  defineProps<{
    /**
     * 占位卡片数量。
     *
     * <p>⚠️ 应当与**真实内容条数**一致（无限加载列表传页大小、推荐位传真实条数）。
     * 早先这里有个 `compact` 开关会在移动端只画前两张"省渲染"，结果是手机上一屏骨架
     * 换成一屏真实卡片时页面猛地长高 —— 骨架屏的价值全在"加载完不跳动"，省这点渲染不划算，
     * 所以那个开关已经去掉。</p>
     */
    count?: number
  }>(),
  { count: 8 },
)
</script>

<template>
  <div class="grid grid-cols-4 gap-20px max-md:(grid-cols-2 gap-12px) max-sm:grid-cols-1">
    <div
      v-for="n in count"
      :key="n"
      class="overflow-hidden rounded-8px border border-solid border-ink-5 bg-white"
    >
      <!-- 封面：h-160px 与 ClassicCards 完全一致（移动端 180px） -->
      <Skeleton height="160px" border-radius="0" class="max-md:h-180px!" />

      <div class="flex flex-col gap-10px p-10px">
        <!-- 课程名（两行） -->
        <Skeleton height="14px" width="82%" />
        <Skeleton height="14px" width="56%" />
        <!-- 讲师 -->
        <Skeleton height="12px" width="46%" />
        <!-- 节数 -->
        <Skeleton height="12px" width="36%" />
        <!-- 底部一行：学习人数 + 价格（价格在右，与真实卡片一致） -->
        <div class="flex items-center justify-between pt-2px">
          <Skeleton height="12px" width="42%" />
          <Skeleton height="16px" width="30%" />
        </div>
      </div>
    </div>
  </div>
</template>
