<script setup lang="ts">
/**
 * 支付倒计时（迁移自 tj-protal/src/pages/pay/components/Countdown.vue）
 *
 * 老项目用 moment 做时间差、在 watchEffect 与 onMounted 里各起一个 setInterval，
 * 并且 `timeOver` 在剩余时间为 0 时会被重复派发（父级会重复跳转首页）。
 * 这里改用 dayjs，并保证：
 *   1. 只有一个定时器（交给 `useInterval`，卸载时由 hook 自动清理）；
 *   2. `timeOver` 只派发一次；
 *   3. endTime 为空 / 非法时不倒计时，等父级把接口数据填进来再开始。
 */
import { ref } from 'vue'
import dayjs from 'dayjs'
import { useInterval } from 'vue-hooks-plus'

const props = withDefaults(
  defineProps<{
    /** 支付超时时间：时间戳（number）或时间字符串（string） */
    endTime?: string | number
  }>(),
  {
    endTime: '',
  },
)

const emit = defineEmits<{
  (e: 'timeOver'): void
}>()

/** 刷新间隔（毫秒）：老项目是每秒一次 */
const TICK_INTERVAL = 1000

/** 剩余分钟 / 秒，均为两位字符串 */
const minutes = ref('00')
const seconds = ref('00')

/**
 * 倒计时刷新间隔。
 *
 * `useInterval` 的 delay 是 `undefined` 时不起定时器，所以「剩余时间归零」时
 * 把它置空就等于老项目的 `clearInterval`；组件卸载时 hook 自己会清理。
 */
const tickDelay = ref<number | undefined>(TICK_INTERVAL)

/** 是否已经派发过超时事件，避免重复跳转 */
let isOver = false

/**
 * 把接口返回的超时时间转成 dayjs 对象。
 * 数字按毫秒时间戳处理，字符串交给 dayjs 解析；解析不出来返回 null。
 */
const resolveEndTime = (): dayjs.Dayjs | null => {
  const { endTime } = props
  if (endTime === '' || endTime === 0) return null

  const target = dayjs(endTime)
  return target.isValid() ? target : null
}

/** 每秒刷新一次剩余时间 */
const tick = (): void => {
  const target = resolveEndTime()
  if (!target) return

  const remainMs = target.diff(dayjs())
  if (remainMs <= 0) {
    minutes.value = '00'
    seconds.value = '00'
    // 停表（等价老项目的 stopTimer）；isOver 保证 timeOver 只派发一次
    tickDelay.value = undefined
    if (!isOver) {
      isOver = true
      emit('timeOver')
    }
    return
  }

  // 向上取整，避免最后一秒还没到就显示 00 : 00
  const totalSeconds = Math.ceil(remainMs / 1000)
  minutes.value = String(Math.floor(totalSeconds / 60)).padStart(2, '0')
  seconds.value = String(totalSeconds % 60).padStart(2, '0')
}

// 与老项目一致：先立刻算一次（首帧不停在 00 : 00），再开始每秒刷新。
// 注意 tick 可能把 tickDelay 置为 undefined，此时 useInterval 不会起定时器。
tick()
useInterval(tick, tickDelay)
</script>

<template>
  <span class="inline-flex items-center">
    <span
      v-for="(char, index) in minutes"
      :key="`m-${index}`"
      class="mx-1px inline-block h-22px min-w-16px rounded-2px bg-ink px-3px text-center text-13px leading-22px text-white"
    >
      {{ char }}
    </span>
    <span class="mx-4px text-ink-3">分</span>
    <span
      v-for="(char, index) in seconds"
      :key="`s-${index}`"
      class="mx-1px inline-block h-22px min-w-16px rounded-2px bg-ink px-3px text-center text-13px leading-22px text-white"
    >
      {{ char }}
    </span>
    <span class="mx-4px text-ink-3">秒</span>
  </span>
</template>
