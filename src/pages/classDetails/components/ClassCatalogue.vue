<script setup lang="ts">
/**
 * 课程目录（迁移自 tj-protal/src/pages/classDetails/components/ClassCatalogue.vue）
 *
 * el-collapse（accordion 单开）→ PrimeVue Accordion，默认展开第一章。
 *
 * 老项目还有两处问题，这里一并修掉：
 *   1. 时长的拼法 `(秒/60).toFixed(0) + '.' + 秒%60` 在 65 秒时会显示成 "1.5"，
 *      改成标准的 mm:ss；
 *   2. 未登录/未报名时点非试看小节，老项目直接 `ElMessage(...)` 后 return，
 *      这里换成 getToast()，行为一致。
 */
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'

import Accordion from 'primevue/accordion'
import AccordionContent from 'primevue/accordioncontent'
import AccordionHeader from 'primevue/accordionheader'
import AccordionPanel from 'primevue/accordionpanel'
import Skeleton from 'primevue/skeleton'

import iconJdks from '@/assets/ico-jdks.svg'
import iconVideo from '@/assets/ico-video.svg'
import type { Id } from '@/api/types'
import Empty from '@/components/Empty.vue'
import type { ChapterItem, SectionItem } from '@/pages/classDetails/types/courseDetail'
import { getToast } from '@/utils/primevue-feedback'

const props = withDefaults(
  defineProps<{
    /** 章 + 小节 */
    data?: ChapterItem[]
    /** 课程 id（雪花号是字符串，所以是 Id；原样透传给接口，不要数值化） */
    id?: Id
    /** 是否已报名（决定非试看小节能不能直接播放） */
    isSignUp?: boolean
    /** 目录是否还在加载：加载中出骨架屏，加载完为空出空状态 */
    loading?: boolean
  }>(),
  {
    data: () => [],
    id: 0,
    isSignUp: false,
    loading: false,
  },
)

const router = useRouter()

/** 当前展开的章，默认第一章 */
const activeChapter = ref<Id>()

watch(
  () => props.data,
  (list) => {
    // 只在还没展开过时给默认值，避免数据刷新后把用户展开的章收起来
    if (activeChapter.value !== undefined) return
    activeChapter.value = list[0]?.id
  },
  { immediate: true },
)

/** 秒 → mm:ss */
const durationText = (seconds?: number): string => {
  const total = Math.max(0, Math.floor(Number(seconds) || 0))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

/** 点击小节：非试看且未报名时只提示不跳转（与老项目一致） */
const playHandle = (section: SectionItem): void => {
  if (!section.trailer && !props.isSignUp) {
    getToast()?.add({
      severity: 'info',
      summary: '提示',
      detail: '该课程章节不支持试看， 请购买后播放',
      life: 3000,
    })
    return
  }
  router.push({ path: '/learning', query: { id: String(props.id), sectionId: String(section.id) } })
}
</script>

<template>
  <div class="pt-16px">
    <template v-if="props.loading && props.data.length === 0">
      <Skeleton height="56px" border-radius="8px" class="my-20px" />
      <Skeleton height="56px" border-radius="8px" class="my-20px" />
      <Skeleton height="56px" border-radius="8px" class="my-20px" />
    </template>

    <Empty v-else-if="props.data.length === 0" desc="暂无课程目录～" />

    <Accordion v-else v-model:value="activeChapter">
      <AccordionPanel v-for="item in data" :key="item.id" :value="item.id">
        <AccordionHeader>
          <div class="fx-sb leading-50px">
            <span>{{ item.name }}</span>
            <span class="pr-20px text-14px font-400 text-ink-3">
              {{ durationText(item.mediaDuration) }}
            </span>
          </div>
        </AccordionHeader>

        <AccordionContent>
          <div
            v-for="it in item.sections ?? []"
            :key="it.id"
            class="fx-sb cursor-pointer px-20px text-16px leading-50px hover:text-main"
            @click="playHandle(it)"
          >
            <div class="flex min-w-0 items-center">
              <img v-if="it.type === 2" :src="iconVideo" alt="" class="mr-10px h-16px w-16px" />
              <img v-else-if="it.type === 3" :src="iconJdks" alt="" class="mr-10px h-16px w-16px" />
              <span class="text-ellipsis-1">{{ it.index }}、{{ it.name }}</span>
            </div>
            <div class="flex shrink-0 items-center text-14px text-ink-3">
              <span
                v-if="it.trailer"
                class="mr-10px rounded-12px bg-danger-soft px-12px py-3px text-12px font-700 leading-20px text-danger hover:(bg-danger text-white)"
              >
                试看
              </span>
              {{ durationText(it.mediaDuration) }}
            </div>
          </div>
        </AccordionContent>
      </AccordionPanel>
    </Accordion>
  </div>
</template>

<style lang="scss" scoped>
/*
 * 覆盖 PrimeVue Accordion 的默认描边/底色，还原老项目的章标题样式。
 * 主题样式是运行时注入的，这里用「两段选择器」提高优先级，避免依赖注入顺序。
 */
:deep(.p-accordion .p-accordionpanel) {
  border: none;
}

:deep(.p-accordion .p-accordionheader) {
  padding: 0 10px 0 25px;
  margin: 20px 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--color-font1);
  background: var(--color-background5);
  border: none;
  border-radius: 8px;
}

:deep(.p-accordion .p-accordioncontent-content) {
  padding: 0;
  font-size: 14px;
}
</style>
