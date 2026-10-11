<script setup lang="ts">
/**
 * 个人中心卡片标题（迁移自 tj-protal/src/pages/personal/components/CardsTitle.vue）。
 *
 * 左侧标题 + 右侧插槽：老项目在「学习计划」卡片里把「本周计划 / 积分奖励」塞进插槽，
 * 所以插槽与标题同一行两端对齐，窄屏放不下时允许换行。
 */
withDefaults(
  defineProps<{
    /** 卡片标题 */
    title?: string
  }>(),
  {
    title: '最近学习',
  },
)
</script>

<template>
  <div class="fx-sb fx-al-ct ft-20 ft-wt-600 max-md:(flex-wrap gap-y-8px)">
    <div>{{ title }}</div>
    <slot />
  </div>
</template>
