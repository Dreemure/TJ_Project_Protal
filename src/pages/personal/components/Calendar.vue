<script setup lang="ts">
/**
 * 打卡日历（迁移自 tj-protal/src/pages/personal/components/Calendar.vue）。
 *
 * 老项目把接口返回的签到记录**按下标**当成每天的状态（`signData[i - startDayWeek]`），
 * 只有后端刚好返回「按天排列的 0/1/99 数组」时才正确，字段一变整块日历就空了。
 * 后端 `querySignRecords()` 返回的其实就是**本月每天的签到位图**（下标 = 日期 - 1，值 0/1），
 * 所以这里把位图还原成「已打卡日期集合」，日历再按日期集合算状态，
 * 而且接口失败也会照常渲染当月日历（全为未打卡），不会白屏。
 *
 * 打卡动作由父页面负责调用签到接口（老项目同样如此），本组件只做乐观标记。
 *
 * 重构（vue-hooks-plus）：签到记录交给 `useRequest`，`loading` 与错误兜底由 hook 统一管理
 * （组件里没有计时 / 轮询逻辑，所以不涉及 `useInterval` / `useTimeout`）。
 */
import dayjs from 'dayjs'
import { computed, ref } from 'vue'
import { useRequest } from 'vue-hooks-plus'

import { getSignRecords } from '@/api/class'
import { unwrapData } from '@/api/types'

/** 打卡状态：1 已打卡 / 0 未打卡 / 99 还没到那天 */
type DayStatus = 0 | 1 | 99

interface CalendarDay {
  date: string
  week: string
  status: DayStatus
}

const emit = defineEmits<{ (e: 'pointsSign', day: CalendarDay): void }>()

const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const

const today = dayjs().format('YYYY-MM-DD')
/** 已打卡日期集合，格式统一为 YYYY-MM-DD（签到后的乐观标记也写在这里） */
const signedDates = ref<Set<string>>(new Set())

const { loading, run: loadSignRecords } = useRequest(() => getSignRecords(), {
  formatResult: (res): Set<string> => {
    // 位图：下标 i 对应本月第 i + 1 天，值为 1 表示当天已签到
    const bits = unwrapData(res) ?? []
    const startOfMonth = dayjs().startOf('month')
    const dates = new Set<string>()

    bits.forEach((bit, index) => {
      if (bit === 1) dates.add(startOfMonth.add(index, 'day').format('YYYY-MM-DD'))
    })

    return dates
  },
  onSuccess: (dates) => {
    signedDates.value = dates
  },
  // 拦截器已提示，这里沿用原 catch 的兜底：日历仍可渲染（全部按未打卡展示）
  onError: () => {
    signedDates.value = new Set()
  },
})

const statusOf = (date: string): DayStatus => {
  if (signedDates.value.has(date)) return 1
  // ISO 日期串直接比大小等价于比日期
  return date > today ? 99 : 0
}

/** 当月日历：首格对齐到周日，末尾补齐整周 */
const days = computed<CalendarDay[]>(() => {
  const start = dayjs().startOf('month')
  // dayjs 的 day() 是 0(周日)~6(周六)，正好等于本月 1 号之前要补的天数
  const offset = start.day()
  const total = Math.ceil((offset + dayjs().daysInMonth()) / 7) * 7

  return Array.from({ length: total }, (_, index) => {
    const date = start.add(index - offset, 'day')
    const text = date.format('YYYY-MM-DD')
    return { date: text, week: WEEK[date.day()] ?? '', status: statusOf(text) }
  })
})

/** 单元格配色；#ECF4FF 是设计稿里一次性出现的浅蓝（老项目同款），其余都用语义色 */
const cellClass = (day: CalendarDay): string => {
  const inMonth = day.date.slice(0, 7) === today.slice(0, 7)
  const base = inMonth ? '' : 'text-ink-4'

  if (day.date === today) return `${base} bg-main text-white`
  if (day.status === 1) return `${base} bg-[#ECF4FF] text-main`
  if (day.status === 0) return `${base} bg-surface-2`
  return base
}

const signHandle = (day: CalendarDay): void => {
  emit('pointsSign', day)
  // 乐观更新：签到成功后父页面可调用本组件的 refresh() 重新拉取校准
  signedDates.value = new Set(signedDates.value).add(day.date)
}

defineExpose({ refresh: loadSignRecords })
</script>

<template>
  <div>
    <div class="mb-20px flex items-center ft-12 leading-18px">
      <div class="mr-20 flex items-center">
        <span class="marg-rt-10 inline-block h-18px w-18px bg-surface-2" />
        未打卡
      </div>
      <div class="flex items-center">
        <span class="marg-rt-10 inline-block h-18px w-18px bg-[#ECF4FF]" />
        已打卡
      </div>
      <span v-if="loading" class="ml-20 text-ink-3">打卡记录加载中…</span>
    </div>

    <div class="grid grid-cols-7 border-l border-t border-solid border-ink-5">
      <span
        v-for="item in WEEK"
        :key="item"
        class="border-b border-r border-solid border-ink-5 text-center leading-40px"
      >
        {{ item }}
      </span>

      <div
        v-for="day in days"
        :key="day.date"
        class="border-b border-r border-solid border-ink-5 text-center ft-14 leading-40px"
        :class="cellClass(day)"
      >
        <template v-if="day.date === today">
          <span v-if="day.status === 1">已打卡</span>
          <span v-else class="block cursor-pointer" @click="signHandle(day)">打卡</span>
        </template>
        <template v-else>{{ day.date.split('-')[2] }}</template>
      </div>
    </div>
  </div>
</template>
