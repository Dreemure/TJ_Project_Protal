<script setup lang="ts">
/**
 * 搜索筛选项（迁移自 tj-protal/src/pages/classSearch/components/SearchKey.vue）
 *
 * 一行标签（如「课程分类 / 收付费」），点击把 `{ key: subKey, value: id }`
 * 抛给父组件重新搜索。
 *
 * 老项目的问题（已修）：
 *   1. 选中项只在 onMounted 取一次 props.active，之后靠父组件 `:key` 强制重建组件来同步；
 *      这里改成 watch 同步；
 *   2. `active` 声明为 String，而分类 id 是数字，`activeId === item.id` 永远不成立，
 *      从分类面板跳过来时高亮会丢；这里统一用 sameId 比较（id 可能是雪花号字符串）。
 */
import { ref, watch } from 'vue'

import { sameId } from '@/api/types'
import type { Id } from '@/api/types'
import type { SearchKeyGroup, SearchKeyPayload } from '@/pages/classSearch/types/courseSearch'

const props = withDefaults(
  defineProps<{
    /** 一组筛选项 */
    data?: SearchKeyGroup
    /** 当前选中项 id（父组件从 URL 同步过来） */
    active?: Id | 'all'
  }>(),
  {
    data: () => ({ subKey: '', title: '', searchKeys: [] }),
    active: 'all',
  },
)

const emit = defineEmits<{ (e: 'searchKey', payload: SearchKeyPayload): void }>()

/** 当前选中项 */
const activeId = ref<Id | 'all'>(props.active)

/** 是否选中：id 可能是字符串（雪花号）也可能是数字，统一用 sameId 比 */
const isActive = (id: Id | 'all'): boolean => sameId(activeId.value, id)

// 父组件（路由变化）更新选中项
watch(
  () => props.active,
  (id) => {
    activeId.value = id ?? 'all'
  },
)

// 选项变化后，若当前选中项已不在列表里（比如从二级分类跳去一级分类）就回到「全部」
watch(
  () => props.data.searchKeys,
  (keys) => {
    if (!keys.some((item) => sameId(item.id, activeId.value))) {
      activeId.value = 'all'
    }
  },
  { immediate: true },
)

/** 点击选中 */
const activeHandle = (id: Id | 'all'): void => {
  activeId.value = id
  emit('searchKey', { key: props.data.subKey, value: id })
}
</script>

<template>
  <div class="my-20px flex flex-wrap items-center gap-x-20px leading-32px ft-wt-600 max-md:my-12px">
    <div class="w-70px shrink-0">{{ data.title }}:</div>
    <div
      v-for="item in data.searchKeys"
      :key="item.id"
      class="cursor-pointer rounded-4px px-10px"
      :class="isActive(item.id) ? 'bg-[#D5E8FF] ft-cl-main ft-wt-600' : 'font-bt1 ft-wt-400'"
      @click="activeHandle(item.id)"
    >
      {{ item.name }}
    </div>
  </div>
</template>
