<script setup lang="ts">
/**
 * 个人中心的「胶囊」标签切换（迁移自 tj-protal/src/pages/personal/components/TableSwitch.vue）。
 *
 * 与公共组件 `@/components/TableSwitchBar.vue`（下划线选中态）功能一致，只是观感不同：
 * 这个版本选中项是深色胶囊，用于我的订单 / 我的优惠券 / 个人设置。
 *
 * 选中态由组件内部维护。老项目在 onMounted 里取 `data[0].id`，
 * 标签数据是异步给出时会直接抛 TypeError，这里换成 watch + 空数组短路；
 * 初始选中第一项**不触发** changeTable，页面按自己的默认 tab 自己拉数据（用 `useRequest` 自动执行
 * 或者进页面时直接调接口都可以）。
 */
import { ref, watch } from 'vue'

import type { TableSwitchItem } from '@/components/types'

const props = withDefaults(
  defineProps<{
    /** 标签项 */
    data?: TableSwitchItem[]
  }>(),
  {
    data: () => [],
  },
)

const emit = defineEmits<{ (e: 'changeTable', id: number): void }>()

const actId = ref<number>()

watch(
  () => props.data,
  (list) => {
    if (list.length === 0) return
    // 选中项仍在列表中就不动，避免父组件刷新数据后选中态被重置回第一项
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
  <div class="flex flex-wrap items-center">
    <span
      v-for="item in data"
      :key="item.id"
      class="marg-rt-20 w-84px cur-pt text-center ft-14 ft-wt-400 max-md:(marg-rt-10 w-auto px-12px)"
      :class="actId === item.id ? 'bt-round bg-ink py-5px !text-white' : 'font-bt2'"
      @click="checkHandle(item.id)"
    >
      {{ item.name }}
    </span>
  </div>
</template>
