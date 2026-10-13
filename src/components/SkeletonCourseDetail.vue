<script setup lang="ts">
/**
 * 课程详情「主体区」骨架屏（左侧标签栏 + 目录 / 右侧推荐栏）。
 *
 * <h3>为什么详情页要单独一个骨架组件</h3>
 * <p>详情页首屏是"顶部信息 + 一次请求 + 目录一次请求"两段式：顶部那块页面自己已经有了
 * 骨架（`classDetails/index.vue` 里的 PrimeVue Skeleton），但**主体区**在目录数据没回来时
 * 原本是一片空白，页脚会直接顶上来 —— 数据到达后整页被推下去一大截。
 * 这个组件把主体区的三块（标签栏、目录行、右侧栏）按真实结构占住位置。</p>
 *
 * <h3>形状对齐</h3>
 * <ul>
 *   <li>左侧：白卡 `rounded-8px p-30px`（移动端 `p-15px`），里面先一行标签、再 6 行目录，
 *       每行是"序号 + 小节名 + 右侧时长" —— 与 `ClassCatalogue` 的行结构一致；</li>
 *   <li>右侧：`md:w-345px`，两块白卡（常见问题 / 猜你喜欢），
 *       宽度断点与真实侧栏完全一致，所以加载完不会左右错位。</li>
 * </ul>
 *
 * <p>移动端隐藏右侧栏：真实布局在 md 以下把侧栏堆到下方（全宽），
 * 骨架若还占着 345px 的窄列会明显对不上。</p>
 *
 * <p>根元素<b>不带</b> `container`：它被放在页面里已经有的 `.container` 里（
 * `classDetails/index.vue` 的主体区），再套一层会多出 24px 左右内边距，
 * 栅格比真实内容窄一圈 —— 加载完照样会左右错位。</p>
 */
import Skeleton from 'primevue/skeleton'

withDefaults(
  defineProps<{
    /** 目录占位行数 */
    rows?: number
  }>(),
  { rows: 6 },
)
</script>

<template>
  <div class="flex w-full flex-col gap-20px md:flex-row">
    <!-- 左侧主区：标签栏 + 目录 -->
    <div class="min-w-0 flex-1 rounded-8px bg-white p-30px max-md:p-15px">
      <!-- 标签栏（课程介绍 / 课程目录 / 问答 / 笔记 / 用户评价） -->
      <div
        class="mb-30px flex items-center gap-24px max-md:(mb-20px flex-wrap gap-x-18px gap-y-14px)"
      >
        <Skeleton v-for="n in 5" :key="n" height="16px" :width="n === 1 ? '52px' : '64px'" />
      </div>

      <!-- 目录行：序号 + 小节名 + 时长 -->
      <div
        v-for="n in rows"
        :key="n"
        class="flex items-center justify-between border-b border-solid border-ink-5 py-16px last:border-b-0"
      >
        <div class="flex min-w-0 flex-1 items-center gap-10px pr-10px">
          <Skeleton shape="circle" size="18px" />
          <Skeleton height="14px" :width="n % 3 === 0 ? '44%' : n % 2 === 0 ? '62%' : '76%'" />
        </div>
        <Skeleton height="14px" width="48px" />
      </div>
    </div>

    <!-- 右侧栏：常见问题 + 猜你喜欢（移动端隐藏，与真实布局的堆叠方向一致） -->
    <div class="hidden w-full shrink-0 flex-col gap-20px md:flex md:w-345px">
      <div class="rounded-8px bg-white p-20px">
        <Skeleton height="18px" width="96px" class="mb-16px" />
        <div v-for="n in 4" :key="n" class="mb-14px flex flex-col gap-8px last:mb-0">
          <Skeleton height="14px" :width="n % 2 === 0 ? '70%' : '86%'" />
          <Skeleton height="12px" width="52%" />
        </div>
      </div>

      <div class="rounded-8px bg-white p-20px">
        <Skeleton height="18px" width="96px" class="mb-16px" />
        <div v-for="n in 3" :key="n" class="mb-15px flex gap-12px last:mb-0">
          <Skeleton width="100px" height="62px" border-radius="8px" class="shrink-0" />
          <div class="flex min-w-0 flex-1 flex-col gap-8px">
            <Skeleton height="14px" width="90%" />
            <Skeleton height="14px" width="64%" />
            <Skeleton height="12px" width="40%" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
