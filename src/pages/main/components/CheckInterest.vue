<script setup lang="ts">
/**
 * 设置学习兴趣弹窗内容（迁移自 tj-protal/src/pages/main/components/CheckInterest.vue）
 *
 * 一级分类分组平铺二级分类，点选 / 取消，最多选 6 个；超出时弹提示
 * （老项目用 ElMessageBox.alert，这里走 PrimeVue 的 confirm 服务）。
 *
 * 与老项目的差异：老项目直接原地修改 Set 再把它交给父组件当「已保存兴趣」用，
 * 这里每次点选都生成新数组再 emit，父组件拿到的永远是明确的新值。
 */
import { ref, watch } from 'vue'

import { sameId } from '@/api/types'
import type { Id } from '@/api/types'
import Empty from '@/components/Empty.vue'
import type { CategoryNode } from '@/components/types'
import { useI18n } from '@/locales'
import { getConfirm } from '@/utils/primevue-feedback'

/** 最多可选兴趣数（老项目硬编码 6） */
const MAX_INTEREST = 6

const { t } = useI18n()

const props = withDefaults(
  defineProps<{
    /** 分类树（一级分类，children 为二级分类） */
    data?: CategoryNode[]
    /** 已选中的兴趣 id（雪花号是字符串，所以是 Id） */
    initValue?: Id[]
  }>(),
  {
    data: () => [],
    initValue: () => [],
  },
)

const emit = defineEmits<{ (e: 'setInterestList', ids: Id[]): void }>()

/** 当前选中项；整体替换而不是原地修改，避免依赖数组的原地变更追踪 */
const selected = ref<Id[]>(props.initValue)

// 父组件重新拉取兴趣（保存成功、再次打开弹窗）后同步选中态
watch(
  () => props.initValue,
  (ids) => {
    selected.value = [...ids]
  },
)

/** 是否已选中（id 可能是字符串 / 数字，用 sameId 比较） */
const isActive = (id: Id): boolean => selected.value.some((item) => sameId(item, id))

/** 点选 / 取消 */
const activeHandle = (id: Id): void => {
  const rest = selected.value.filter((item) => !sameId(item, id))

  // 长度没变说明原来没选中：走「新增」分支
  if (rest.length === selected.value.length) {
    if (rest.length >= MAX_INTEREST) {
      getConfirm()?.require({
        header: t('main.interestLimitHeader'),
        message: t('main.interestLimitMessage', { count: MAX_INTEREST }),
        icon: 'pi pi-exclamation-circle',
        acceptLabel: t('main.gotIt'),
        // 老项目是 ElMessageBox.alert（只有「知道了」），这里把取消按钮藏起来
        rejectProps: { style: { display: 'none' } },
        accept: () => {},
      })
      return
    }
    rest.push(id)
  }

  selected.value = rest
  emit('setInterestList', [...rest])
}
</script>

<template>
  <Empty v-if="data.length === 0" :desc="t('main.emptyInterest')" />

  <!-- 老项目固定两列 50%，md 以下收成单列 -->
  <div v-else class="flex flex-wrap justify-between">
    <div v-for="item in data" :key="item.id" class="w-full md:w-1/2 md:pr-20px">
      <div class="ft-12 ft-cl-des">{{ item.name }}</div>
      <div class="flex flex-wrap">
        <span
          v-for="child in item.children"
          :key="child.id"
          class="marg-bt-10 mr-20px mt-10px inline-block cursor-pointer select-none rounded-16px border border-solid px-20px text-12px leading-30px"
          :class="
            isActive(child.id)
              ? 'border-main bg-[#D5E8FF] text-main'
              : 'border-ink-5 bg-surface-5 text-ink'
          "
          @click="activeHandle(child.id)"
        >
          {{ child.name }}
        </span>
      </div>
    </div>
  </div>
</template>
