<script setup lang="ts">
/**
 * 搜索页排序条（迁移自 tj-protal/src/pages/classSearch/components/SortBar.vue）
 *
 * 选中项由组件自己维护，点击时把排序字段通过 sortHandle 抛给父组件重新搜索。
 */
import { ref } from 'vue'

import type { SortOption } from '@/pages/classSearch/types/courseSearch'

withDefaults(
  defineProps<{
    /** 排序项 */
    data?: SortOption[]
  }>(),
  { data: () => [] },
)

const emit = defineEmits<{ (e: 'sortHandle', value: string): void }>()

/** 当前选中的排序字段，默认「推荐」(all) */
const activeKey = ref('all')

/** 点击选中 */
const activeHandle = (value: string): void => {
  activeKey.value = value
  emit('sortHandle', value)
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-20px gap-y-8px">
    <span
      v-for="item in data"
      :key="item.value"
      class="font-bt3 cursor-pointer rounded-20px px-14px py-4px text-14px"
      :class="activeKey === item.value ? 'bg-main ft-cl-wt ft-wt-600' : 'text-ink ft-wt-400'"
      @click="activeHandle(item.value)"
    >
      {{ item.key }}
    </span>
  </div>
</template>
