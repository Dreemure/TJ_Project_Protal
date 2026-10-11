<script setup lang="ts">
/**
 * 排序栏（迁移自 tj-protal/src/pages/classDetails/components/SortBar.vue）
 *
 * 说明：老项目的课程详情页其实并没有引用这个组件（遗留文件），这里按原契约
 * 原样迁移备用：props 是带 key/value 的选项数组，切换时 emit `sortHandle`。
 */
import { ref } from 'vue'

interface SortItem {
  /** 展示文案 */
  key: string
  /** 排序值 */
  value: string
}

withDefaults(
  defineProps<{
    data?: SortItem[]
  }>(),
  { data: () => [] },
)

const emit = defineEmits<{ (e: 'sortHandle', value: string): void }>()

/** 当前选中项；老项目把初始值写死成 'all'，这里保持一致 */
const activeKey = ref('all')

const activeHandle = (value: string): void => {
  activeKey.value = value
  emit('sortHandle', value)
}
</script>

<template>
  <div class="flex flex-wrap">
    <span
      v-for="item in data"
      :key="item.value"
      class="mr-20px mb-10px cursor-pointer rounded-20px px-14px py-4px text-14px"
      :class="activeKey === item.value ? 'bg-main font-600 text-white' : 'text-ink'"
      @click="activeHandle(item.value)"
    >
      {{ item.key }}
    </span>
  </div>
</template>
