<script setup lang="ts">
/**
 * 课程介绍（迁移自 tj-protal/src/pages/classDetails/components/ClassAbout.vue）
 *
 * 讲师轮播：老项目用 swiper，规范 §2 要求换成 PrimeVue Carousel。
 * 每页固定 1 组（组内 2 位老师），窄屏时组内两位老师竖排，
 * 这样「上一组 / 下一组」的页码始终等于分组数，翻页按钮可以自己画（与老项目位置一致）。
 */
import { computed, ref } from 'vue'

import Carousel from 'primevue/carousel'

import defaultAvatar from '@/assets/anonymity.png'
import type { CourseDetail, TeacherSlide } from '@/pages/classDetails/types/courseDetail'

const props = withDefaults(
  defineProps<{
    baseDetailsData?: CourseDetail | Record<string, never>
    /** 讲师分组，每组最多 2 位 */
    baseClassTeacher?: TeacherSlide[]
  }>(),
  {
    baseDetailsData: () => ({}),
    baseClassTeacher: () => [],
  },
)

/** 当前组下标（0 起） */
const page = ref(0)

/** 是否显示翻页按钮：只有一组时不显示 */
const showNavigator = computed(() => props.baseClassTeacher.length > 1)

function courseText(text: string | undefined, ...placeholders: string[]): string {
  const value = text?.trim() ?? ''
  return placeholders.includes(value) ? '' : value
}

const introduction = computed(() =>
  courseText(props.baseDetailsData.introduce, '课程介绍', '课程简介'),
)
const audience = computed(() => courseText(props.baseDetailsData.usePeople, '适用人群', '适学人群'))
const detail = computed(() => courseText(props.baseDetailsData.detail, '课程详情'))

const prev = (): void => {
  if (page.value > 0) page.value -= 1
}

const next = (): void => {
  if (page.value < props.baseClassTeacher.length - 1) page.value += 1
}

/** 讲师头像兜底：老项目写的是 /img-tx/default-user-icon.jpg，那个路径两个项目里都不存在 */
const avatarOf = (icon?: string): string => icon || defaultAvatar
const onAvatarError = (event: Event): void => {
  const image = event.currentTarget as HTMLImageElement
  image.src = defaultAvatar
}

/**
 * Carousel 的 #item 插槽参数在 PrimeVue 的类型里是 any，这里统一收窄成「一组讲师」，
 * 避免在模板里写 TS 类型断言（模板断言依赖编译器的 TS 支持，运行时更容易出问题）。
 */
const asTeachers = (value: unknown): TeacherSlide =>
  Array.isArray(value) ? (value as TeacherSlide) : []
</script>

<template>
  <div class="mt-18px space-y-22px text-14px leading-26px">
    <section>
      <h2 class="mb-6px text-18px font-600">课程简介</h2>
      <p v-if="introduction" class="whitespace-pre-line">{{ introduction }}</p>
      <p v-else class="text-ink-3">暂无课程简介，可切换到课程目录查看章节。</p>
    </section>

    <section v-if="audience">
      <h2 class="mb-6px text-18px font-600">适学人群</h2>
      <p class="whitespace-pre-line">{{ audience }}</p>
    </section>

    <section v-if="baseClassTeacher.length > 0">
      <div class="relative">
        <h2 class="mb-8px text-18px font-600">授课老师</h2>

        <!-- 翻页按钮：老项目放在标题右侧，仅多个分组时出现 -->
        <div v-if="showNavigator" class="absolute right-0 top-6px flex items-center gap-17px">
          <button
            type="button"
            class="h-21px w-21px cursor-pointer rounded-full border-none bg-white text-main shadow-[0px_0px_10px_rgba(211,211,211,1)] disabled:text-surface-6"
            :disabled="page === 0"
            aria-label="上一组老师"
            @click="prev"
          >
            <i class="pi pi-angle-left text-12px" />
          </button>
          <button
            type="button"
            class="h-21px w-21px cursor-pointer rounded-full border-none bg-white text-main shadow-[0px_0px_10px_rgba(211,211,211,1)] disabled:text-surface-6"
            :disabled="page === baseClassTeacher.length - 1"
            aria-label="下一组老师"
            @click="next"
          >
            <i class="pi pi-angle-right text-12px" />
          </button>
        </div>
      </div>

      <div class="mt-8px">
        <Carousel
          v-model:page="page"
          :value="baseClassTeacher"
          :num-visible="1"
          :num-scroll="1"
          :show-indicators="false"
          :show-navigators="false"
        >
          <template #item="{ data }">
            <div class="flex gap-20px max-md:flex-col">
              <div
                v-for="it in asTeachers(data)"
                :key="it.id"
                class="min-w-0 flex-1 rounded-8px bg-surface-5 p-16px"
              >
                <div class="flex items-center">
                  <img
                    :src="avatarOf(it.icon)"
                    alt=""
                    class="mr-12px h-52px w-52px rounded-full object-cover"
                    @error.once="onAvatarError"
                  />
                  <div>
                    <div class="font-600">{{ it.name || '讲师' }}</div>
                    <div v-if="it.job" class="text-ink-3">{{ it.job }}</div>
                  </div>
                </div>
                <p v-if="it.introduce" class="mt-8px whitespace-pre-line">{{ it.introduce }}</p>
              </div>
            </div>
          </template>
        </Carousel>
      </div>
    </section>

    <section v-if="detail">
      <h2 class="mb-6px text-18px font-600">课程详情</h2>
      <p class="whitespace-pre-line">{{ detail }}</p>
    </section>
  </div>
</template>
