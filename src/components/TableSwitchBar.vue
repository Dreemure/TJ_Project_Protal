<script setup lang="ts">
/**
 * 切换标签栏（迁移自 tj-protal/src/components/TableSwitchBar.vue）
 *
 * 选中态由组件自己维护，切换时通过 changeTable 把 id 抛给父组件去拉数据。
 */
import { ref, watch } from 'vue'

import type { TableSwitchItem } from '@/components/types'

const props = withDefaults(
  defineProps<{
    /** 标签项 */
    data?: TableSwitchItem[]
  }>(),
  { data: () => [] },
)

const emit = defineEmits<{ (e: 'changeTable', id: number): void }>()

/**
 * 当前选中项。
 *
 * 老项目在 onMounted 里直接取 data[0].id：标签数据是接口/计算属性异步给出的，
 * 挂载时还是空数组就会抛 TypeError（课程详情页的 tableBar 就属于这种）。
 * 这里改成 watch + 空数组短路，数据到了再选中第一项。
 */
const actId = ref<number>()

watch(
  () => props.data,
  (list) => {
    if (list.length === 0) return
    // 当前选中项仍在列表中就不动，避免父组件刷新数据后选中态被重置
    if (actId.value !== undefined && list.some((item) => item.id === actId.value)) return
    actId.value = list[0]?.id
  },
  { immediate: true },
)

const checkHandle = (id: number): void => {
  actId.value = id
  emit('changeTable', id)
}
</script>

<template>
  <div class="fx-al-ct max-md:(flex-wrap gap-y-18px)">
    <span
      v-for="item in data"
      :key="item.id"
      class="marg-rt-20 cur-pt"
      :class="actId === item.id ? 'act ft-wt-600' : 'font-bt4 ft-wt-400'"
      @click="checkHandle(item.id)"
    >
      {{ item.name }}
    </span>
  </div>
</template>

<style lang="scss" scoped>
/* 选中态下划线是伪元素，UnoCSS 表达不了 */
.act {
  position: relative;

  &::before {
    position: absolute;
    bottom: -8px;
    left: 50%;
    width: 33px;
    height: 4px;
    content: '';
    background: var(--color-main);
    border-radius: 4px;
    transform: translateX(-50%);
  }
}
</style>
