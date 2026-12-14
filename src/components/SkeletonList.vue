<script setup lang="ts">
/**
 * 通用列表 / 卡片 / 详情骨架屏（PrimeVue Skeleton）。
 *
 * 与 `SkeletonCourseGrid.vue` 共用同一套 PrimeVue Aura 主题与 UnoCSS 栅格断点，
 * 补齐个人中心（课程/收藏/优惠券/考试/消息/订单）与领券中心的加载态，消除“数据加载中…”
 * 纯文本闪屏与加载完成后的版面跳动（CLS）。
 */
import Skeleton from 'primevue/skeleton'

withDefaults(
  defineProps<{
    /**
     * 形态：
     *  - `row`：列表/表格/消息/订单行占位
     *  - `card`：双列卡片占位（领券中心、我的优惠券等）
     *  - `detail`：详情页首屏（头部概览 + 若干内容块）
     */
    variant?: 'row' | 'card' | 'detail'
    /** 占位条数 / 卡片数 */
    count?: number
  }>(),
  { variant: 'row', count: 4 },
)
</script>

<template>
  <!-- 列表 / 表格行骨架 -->
  <div v-if="variant === 'row'" class="flex flex-col gap-12px py-12px" aria-busy="true">
    <div
      v-for="n in count"
      :key="n"
      class="flex items-center justify-between gap-16px rounded-8px border border-solid border-ink-5 bg-white p-16px max-md:(flex-col items-start gap-10px p-12px)"
    >
      <div class="flex min-w-0 flex-1 items-center gap-12px max-md:w-full">
        <Skeleton width="44px" height="44px" border-radius="6px" class="shrink-0" />
        <div class="flex min-w-0 flex-1 flex-col gap-8px">
          <Skeleton height="16px" width="65%" />
          <Skeleton height="12px" width="42%" />
        </div>
      </div>
      <div class="flex shrink-0 items-center gap-12px max-md:(w-full justify-between)">
        <Skeleton height="16px" width="72px" />
        <Skeleton height="28px" width="76px" border-radius="14px" />
      </div>
    </div>
  </div>

  <!-- 双列卡片骨架（优惠券 / 收藏卡） -->
  <div
    v-else-if="variant === 'card'"
    class="grid grid-cols-2 gap-20px py-12px max-md:(grid-cols-1 gap-12px)"
    aria-busy="true"
  >
    <div
      v-for="n in count"
      :key="n"
      class="flex overflow-hidden rounded-8px border border-solid border-ink-5 bg-white max-md:flex-col"
    >
      <Skeleton
        height="140px"
        width="150px"
        border-radius="0"
        class="shrink-0 max-md:(h-84px! w-full!)"
      />
      <div class="flex flex-1 flex-col justify-center gap-10px p-16px">
        <Skeleton height="18px" width="70%" />
        <Skeleton height="13px" width="55%" />
        <Skeleton height="13px" width="45%" />
      </div>
    </div>
  </div>

  <!-- 详情页骨架 -->
  <div v-else class="flex flex-col gap-16px py-12px" aria-busy="true">
    <div class="rounded-8px border border-solid border-ink-5 bg-white p-20px">
      <Skeleton height="22px" width="38%" class="mb-14px" />
      <div class="grid grid-cols-3 gap-12px max-md:grid-cols-1">
        <Skeleton height="14px" width="78%" />
        <Skeleton height="14px" width="66%" />
        <Skeleton height="14px" width="72%" />
      </div>
    </div>
    <div
      v-for="n in count"
      :key="n"
      class="rounded-8px border border-solid border-ink-5 bg-white p-20px"
    >
      <Skeleton height="18px" width="52%" class="mb-12px" />
      <Skeleton height="14px" width="92%" class="mb-8px" />
      <Skeleton height="14px" width="76%" />
    </div>
  </div>
</template>
