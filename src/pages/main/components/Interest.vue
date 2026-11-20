<script setup lang="ts">
/**
 * 首页兴趣模块（迁移自 tj-protal/src/pages/main/components/Interest.vue）
 *
 * 左侧是当前课程的讲师大图（悬浮右侧列表项时切换），右侧是该兴趣分类下的课程，
 * 点击课程或「立即报名」跳课程详情；「修改兴趣」把事件抛给首页去开设置弹窗。
 *
 * 老项目的问题（已修）：
 *   1. `teacherInfo` 初始化成 `{}`，而 `v-if="teacherInfo"` 对空对象也成立，
 *      于是「该兴趣分类下无课程」的空状态永远不会出现；
 *   2. 兴趣列表为空时 `props.data[Symbol.iterator]().next().value.id` 直接抛 TypeError；
 *   3. 右侧列表 `overflow: hidden` 会把超过 5 条的课程裁掉且无法滚动；
 *   4. 兴趣数据用 Set 传递 + `:key` 强制重建组件，这里改成数组 + watch。
 */
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useRequest } from 'vue-hooks-plus'
import Skeleton from 'primevue/skeleton'

import { getClassList } from '@/api/class'
import type { CourseVO } from '@/api/class'
import { unwrapData } from '@/api/types'
import type { Id } from '@/api/types'
import defaultAvatar from '@/assets/icon_touxiang.png'
import CourseCover from '@/components/CourseCover.vue'
import Empty from '@/components/Empty.vue'
import TableSwitchBar from '@/components/TableSwitchBar.vue'
import type { TableSwitchItem } from '@/components/types'
import { useI18n } from '@/locales'
import type { InterestCourse, InterestTag } from '@/pages/main/types/main'

const props = withDefaults(
  defineProps<{
    /** 我的兴趣（二级分类） */
    data?: InterestTag[]
  }>(),
  { data: () => [] },
)

const emit = defineEmits<{ (e: 'setInterest', value: boolean): void }>()

const router = useRouter()
// 类型安全的 useI18n（key 写错在编译期就会报错），统一从 @/locales 导入
const { t } = useI18n()

/** 左侧展示的课程：默认第一条，悬浮右侧列表项时切换（模板里要直接赋值，所以保持可写 ref） */
const current = ref<InterestCourse>()

/** 接口返回 CourseVO，页面只用到这几个字段，收敛成 InterestCourse（并给缺省值兜底） */
const toInterestCourse = (raw: CourseVO): InterestCourse => ({
  id: raw.id,
  name: raw.name,
  coverUrl: raw.coverUrl,
  icon: raw.icon,
  teacher: raw.teacher && !/^\d+$/.test(raw.teacher) ? raw.teacher : undefined,
  sections: raw.sections ?? 0,
  sold: raw.sold ?? 0,
})

/**
 * 按二级分类 id 拉课程列表。
 *
 * 用 `manual: true` + 下面的 watch 触发：首屏兴趣数据到达、切换兴趣标签都要按新 id 重拉，
 * 而且「兴趣列表为空」时要顺手清空课程——这些不是单纯的「依赖变了就重跑」，
 * 所以保留老代码的 watch 结构，只把请求本身交给 useRequest。
 */
const courseRequest = useRequest((id: Id) => getClassList(id), {
  formatResult: (res) => (unwrapData(res) ?? []).map(toInterestCourse),
  manual: true,
  onSuccess: (list) => {
    // 默认选中第一条
    current.value = list[0]
  },
  onError: () => {
    // 拦截器已统一提示，这里只保证页面不崩
    courseRequest.mutate(undefined)
    current.value = undefined
  },
})
const { run: loadCourses } = courseRequest
const { loading } = courseRequest
/** 当前兴趣下的课程列表；data 首屏（以及请求失败后）是 undefined，沿用空数组兜底 */
const classList = computed<InterestCourse[]>(() => courseRequest.data.value ?? [])

// 兴趣列表变化（含首屏数据到达）后默认选中第一项
watch(
  () => props.data,
  (list) => {
    const first = list[0]
    if (!first) {
      // 兴趣列表为空：清掉上一次的课程，回到空状态
      courseRequest.mutate(undefined)
      current.value = undefined
      return
    }
    loadCourses(first.id)
  },
  { immediate: true },
)

/**
 * 切换标签栏的数据：兴趣分类 id 可能是雪花号（字符串），而 `TableSwitchBar` 的 tab key 是数字，
 * 所以用**下标**当 tab key，切换时再按下标取回真正的分类 id 去拉课程。
 */
const tabs = computed<TableSwitchItem[]>(() =>
  props.data.map((item, index) => ({ id: index, name: item.name })),
)

/** 切换兴趣标签：tab key 是下标 */
const checkHandle = (index: number): void => {
  const tag = props.data[index]
  if (!tag) return
  loadCourses(tag.id)
}

/** 修改兴趣：交给首页打开设置弹窗 */
const changeHandle = (): void => {
  emit('setInterest', true)
}

/** 跳课程详情：老项目 /details?id=xxx，本项目是 /classDetails?id=xxx */
const goDetails = (id?: Id): void => {
  if (id === undefined) return
  router.push({ path: '/classDetails', query: { id: String(id) } })
}
</script>

<template>
  <div>
    <!-- 兴趣标签 + 修改兴趣 -->
    <div
      class="flex items-center justify-between pt-30px max-md:(flex-col items-start gap-10px pt-16px)"
    >
      <TableSwitchBar :data="tabs" @change-table="checkHandle" />
      <button
        type="button"
        class="shrink-0 border-none bg-transparent ft-14 font-bt"
        @click="changeHandle"
      >
        {{ t('main.editInterest') }}
      </button>
    </div>

    <!-- 加载中：与真实结构一致的骨架（左大图 + 右列表），避免加载完两栏高度跳变 -->
    <div v-if="loading" class="flex gap-20px pt-30px pb-40px max-md:(flex-col gap-12px pb-24px)">
      <div
        class="h-301px flex-1 overflow-hidden rounded-8px bg-white shadow-[0_2px_12px_-6px_rgba(25,35,43,0.16)] max-md:h-200px md:rounded-r-0"
      >
        <Skeleton height="100%" border-radius="0" />
      </div>
      <div
        class="h-301px w-full bg-white p-20px max-md:(h-auto p-12px) md:(min-w-0 flex-1 rounded-l-0)"
      >
        <div class="flex flex-col gap-14px">
          <div v-for="n in 6" :key="n" class="flex items-center justify-between">
            <Skeleton height="14px" :width="n % 2 === 0 ? '52%' : '68%'" />
            <Skeleton height="12px" width="22%" />
          </div>
        </div>
      </div>
    </div>

    <!-- 课程为空：老项目这块因为判断写错从来没出现过 -->
    <div v-else-if="classList.length === 0" class="pt-30px pb-40px max-md:pb-24px">
      <div class="fx-ct h-301px w-full bg-white max-md:h-200px">
        <Empty :desc="t('main.emptyInterestCourse')" />
      </div>
    </div>

    <div v-else class="flex pt-30px pb-40px max-md:(flex-col gap-12px pt-20px pb-24px)">
      <!-- 讲师大图 -->
      <div
        class="relative h-301px w-full overflow-hidden rounded-8px max-md:h-200px md:(min-w-0 flex-1 rounded-r-0)"
      >
        <CourseCover class="h-full w-full" :src="current?.coverUrl" :alt="current?.name ?? ''" />
        <div
          class="absolute bottom-0 left-0 flex w-full items-center justify-between gap-12px rounded-b-8px bg-[rgba(0,0,0,0.45)] p-20px text-white max-md:p-12px"
        >
          <div v-if="current" class="min-w-0 flex-1">
            <h3 class="truncate text-16px font-600" :title="current.name">
              {{ current.name }}
            </h3>
            <div v-if="current.teacher" class="mt-4px flex items-center gap-6px text-12px">
              <img
                :src="current.icon || defaultAvatar"
                alt=""
                class="size-20px shrink-0 rounded-full object-cover"
              />
              <span class="truncate">{{ t('main.teacherLabel') }}{{ current.teacher }}</span>
            </div>
          </div>
          <button
            type="button"
            class="bt-red ml-auto w-auto! shrink-0 rounded-16px border-none px-20px! text-14px! leading-32px!"
            @click="goDetails(current?.id)"
          >
            {{ t('main.enrollNow') }}
          </button>
        </div>
      </div>

      <!-- 课程列表 -->
      <div
        class="h-301px w-full bg-white p-20px max-md:(h-auto p-12px) md:(min-w-0 flex-1 rounded-l-0)"
      >
        <!-- 滚动容器自己限高：老项目是 overflow: hidden，超过 5 条的课程会被直接裁掉 -->
        <div class="h-full overflow-y-auto max-md:(h-auto max-h-256px)">
          <div
            v-for="(item, index) in classList"
            :key="item.id ?? index"
            data-reveal-interest
            class="group flex cursor-pointer items-center justify-between rounded-4px px-12px py-8px transition-colors duration-200 hover:(bg-surface-5 font-600 text-main) motion-reduce:transition-none"
            @mouseover="current = item"
            @click="goDetails(item.id)"
          >
            <span class="truncate">{{ item.name }}</span>
            <span class="hidden shrink-0 pl-10px text-12px font-400 text-ink-3 group-hover:block">
              {{ t('main.sectionCount', { count: item.sections }) }}
              <i class="relative -top-3px text-16px not-italic">.</i>
              {{ t('main.learningCount', { count: item.sold }) }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
