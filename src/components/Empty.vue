<script setup lang="ts">
/**
 * 空状态（迁移自 tj-protal/src/components/Empty.vue）
 *
 * 两种配色，对应老项目的 type 参数：
 *   - 默认：深色文字 + 彩色插图，用于白色卡片容器
 *   - type=true：白色文字 + 单色插图，用于深色底 / 图片浮层（如学习页播放器区域）
 */
import emptyImage from '@/assets/img_empty.png'
import emptyImageLight from '@/assets/img_empty1.png'

withDefaults(
  defineProps<{
    /** 是否用于深色背景（沿用老项目的参数名 type） */
    type?: boolean
    /** 空状态文案 */
    desc?: string
  }>(),
  {
    type: false,
    desc: '一条数据也没有～',
  },
)
</script>

<template>
  <!-- h-full 依赖父容器高度，父容器没给高度时等价于 auto（与老项目一致） -->
  <div
    class="fx-cl-ct h-full w-full ft-14 ft-wt-400 leading-70px"
    :class="type ? 'text-white' : 'text-ink'"
  >
    <img
      :src="type ? emptyImageLight : emptyImage"
      alt=""
      class="shrink-0"
      :class="type ? 'h-94px w-104px' : 'h-144px w-162px'"
    />
    <div>{{ desc }}</div>
  </div>
</template>
