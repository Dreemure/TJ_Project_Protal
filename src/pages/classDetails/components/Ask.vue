<script setup lang="ts">
/**
 * 常见问题（迁移自 tj-protal/src/pages/classDetails/components/Ask.vue）
 *
 * 桌面端鼠标悬浮在问题上时，左侧弹出答案气泡；窄屏没有 hover，
 * 改成把答案直接铺在问题下方（见文件末尾的媒体查询）。
 */
import type { FaqItem } from '@/pages/classDetails/types/courseDetail'

withDefaults(
  defineProps<{
    /** 静态的常见问题列表 */
    data?: FaqItem[]
  }>(),
  { data: () => [] },
)
</script>

<template>
  <div class="mb-20px rounded-8px bg-white p-30px max-md:p-15px">
    <div class="mb-10px text-20px font-600">常见问题</div>

    <ul>
      <li
        v-for="(item, index) in data"
        :key="index"
        class="ask-item relative cursor-pointer list-disc py-10px pl-4px text-14px hover:text-main"
      >
        {{ item.ask }}
        <span class="ask-answer">{{ item.answer }}</span>
      </li>
    </ul>
  </div>
</template>

<style lang="scss" scoped>
/* 答案气泡要定位 + 用伪元素拼箭头，UnoCSS 表达不了，按规范第 4 节用 SCSS */
.ask-answer {
  display: none;
}

@media (min-width: 768px) {
  .ask-item:hover .ask-answer {
    position: absolute;
    top: -10px;
    left: -320px;
    display: block;
    width: 298px;
    min-height: 52px;
    padding: 10px;
    font-size: 14px;
    line-height: 25px;
    color: var(--color-font1);
    background: var(--color-white);
    border-radius: 8px;
    box-shadow: 0 0 6px 2px rgba(108, 112, 118, 0.17);

    &::after,
    &::before {
      position: absolute;
      top: 25px;
      right: -8px;
      width: 15px;
      height: 15px;
      content: '';
      background: var(--color-white);
      transform: rotate(45deg);
      box-shadow: 0 0 6px 2px rgba(108, 112, 118, 0.17);
    }

    /* 盖住箭头的阴影，做出「气泡 + 尖角」的拼接效果 */
    &::before {
      right: -6px;
      z-index: 2;
      width: 17px;
      height: 17px;
      box-shadow: 0 0 6px 2px var(--color-white);
    }
  }
}

@media (max-width: 767px) {
  .ask-answer {
    display: block;
    padding-top: 6px;
    line-height: 22px;
    color: var(--color-font3);
  }
}
</style>
