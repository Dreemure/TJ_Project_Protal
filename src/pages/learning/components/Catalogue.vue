<script setup lang="ts">
/**
 * 学习目录（迁移自 tj-protal/src/pages/learning/components/Catalogue.vue）
 *
 * el-collapse（accordion 单开）→ PrimeVue Accordion；深浅配色沿用学习页的暗色主题。
 *
 * 修掉的老项目问题：
 *   1. 自动连播的 `next()` 里内层循环写的是 `for (let j = 0; j < ss.length; i++)`
 *      （自增的是外层 i），一进循环就会越界/死循环，「播完自动下一节」实际不可用；
 *   2. 小节时长拼的是 `item.mediaDuration % 60`（取的是「章」的秒数，而且不补零）；
 *   3. `startIcon` 在三个分支后面又跟了一个无条件代码块，把结果覆盖回「未播放」，
 *      已学完 / 学到一半永远显示同一个图标；
 *   4. `isPlay()` 在渲染期间调用 `openItem()` 发事件（渲染副作用）。
 */
import { inject, ref, watch } from 'vue'

import Accordion from 'primevue/accordion'
import AccordionContent from 'primevue/accordioncontent'
import AccordionHeader from 'primevue/accordionheader'
import AccordionPanel from 'primevue/accordionpanel'

import { sameId } from '@/api/types'
import type { Id } from '@/api/types'
import type {
  ChapterItem,
  CurrentPlayData,
  PlayHandlePayload,
  SectionItem,
} from '@/pages/learning/types/learning'

const props = withDefaults(
  defineProps<{
    /** 章 + 小节 */
    data?: ChapterItem[]
    /** 默认展开/高亮的小节 id */
    playId?: string
    /** 视频是否播完：播完自动进下一节 */
    finished?: boolean
  }>(),
  {
    data: () => [],
    playId: '',
    finished: false,
  },
)

const emit = defineEmits<{
  (e: 'playHadle', payload: PlayHandlePayload): void
  (e: 'openCatalogue', chapterId: Id): void
}>()

/** 父页面 provide 的当前播放数据 */
const currentPlayData = inject<CurrentPlayData | undefined>('currentPlayData')

/** 当前高亮的小节 id（统一按字符串比较，路由里的 sectionId 是字符串） */
const activeId = ref<string>(String(props.playId))
/** 当前展开的章 */
const activeChapter = ref<Id>()

/** 秒 → mm:ss */
const durationText = (seconds?: number): string => {
  const total = Math.max(0, Math.floor(Number(seconds) || 0))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

/** 小节左侧状态图标：考试 / 已学完 / 学到一半 / 未播放 */
const startIcon = (item: SectionItem): string => {
  if (item.type === 3) return 'iconfont zhy-a-ico-jdks2x'
  if (item.finished === true) return 'iconfont zhy-a-ico-wc2x'
  if (item.finished === false && (item.moment ?? 0) > 0) return 'iconfont zhy-a-ico-502x1'
  return 'iconfont zhy-a-ico-sp-sei2x'
}

/** 找到小节所在的章 */
const chapterOf = (sectionId: string): ChapterItem | undefined =>
  (props.data ?? []).find((item) =>
    (item.sections ?? []).some((section) => sameId(section.id, sectionId)),
  )

/** 当前播放的小节变化时：更新高亮并展开所在章（替代老项目在渲染里发事件的写法） */
watch(
  () => String(currentPlayData?.sectionId ?? props.playId ?? ''),
  (id) => {
    if (!id) return
    activeId.value = id
    const chapter = chapterOf(id)
    if (chapter) activeChapter.value = chapter.id
  },
  { immediate: true },
)

/** 章展开时通知页面，用于记录「当前章」（新增笔记需要 chapterId） */
watch(activeChapter, (id) => {
  if (id !== undefined) emit('openCatalogue', id)
})

/** 点击小节：type 2 是视频（tp=1），type 3 是考试（tp=3），带练习的小节点「练习」时 tp=2 */
const play = (item: SectionItem, tp: string | number): void => {
  activeId.value = String(item.id)
  emit('playHadle', { item, tp })
}

/** 视频播完后按目录顺序找下一节（跳过考试），没有下一节就通知页面「本章学完」 */
const goNext = (): void => {
  const flat = (props.data ?? []).flatMap((chapter) => chapter.sections ?? [])
  const index = flat.findIndex((section) => sameId(section.id, activeId.value))
  const next = index < 0 ? undefined : flat.slice(index + 1).find((item) => item.type !== 3)

  if (!next) {
    emit('playHadle', { tp: 0 })
    return
  }
  activeId.value = String(next.id)
  emit('playHadle', { item: next, tp: 1 })
}

watch(
  () => props.finished,
  (done) => {
    if (done) goNext()
  },
)

/** 考试/练习类型的小节不允许直接当视频播 */
const playSection = (item: SectionItem): void => {
  play(item, item.type === 3 ? 3 : 1)
}
</script>

<template>
  <div class="px-10px">
    <Accordion v-model:value="activeChapter">
      <AccordionPanel v-for="item in data" :key="item.id" :value="item.id">
        <AccordionHeader>
          <!--
            ⚠️ 必须带 `truncate`：只有 `overflow-hidden` + 定高时，超长章名会被**硬切在半字上**
            （实测「第一章 Java 快速入门与开发环境搭建完整流程」内容 80px 高、
            容器只有 40px，`text-overflow` 是 `clip`）—— 看起来像坏掉而不是"有意省略"。
            ⚠️ 内层 `<span>` 不能加 `inline-block`：inline-block 会形成一个不受父级
            `text-overflow` 管辖的盒子，省略号就不会出现。用 `align-middle` 保持垂直居中。
          -->
          <div class="h-40px w-full truncate text-16px leading-40px">
            <span class="ft-wt-600 align-middle">{{ item.name }}</span>
          </div>
        </AccordionHeader>

        <AccordionContent>
          <div
            v-for="it in item.sections ?? []"
            :key="it.id"
            class="catalogue-item relative my-5px mb-20px cursor-pointer leading-20px last:mb-0"
            :class="sameId(activeId, it.id) ? 'play-act text-main' : 'text-dim-1'"
            @click="playSection(it)"
          >
            <i :class="startIcon(it)" class="relative top-1px mr-4px" />
            <span class="marg-rt-10">{{ it.name }}</span>
            <span v-if="it.hasTest" class="chapter-badge" @click.stop="play(it, 2)"> 练习 </span>
            <span v-if="it.trailer" class="ml-10px text-12px font-700 text-danger">试看</span>
            <span v-if="it.mediaDuration" class="float-right">{{
              durationText(it.mediaDuration)
            }}</span>
          </div>
        </AccordionContent>
      </AccordionPanel>
    </Accordion>
  </div>
</template>

<style lang="scss" scoped>
/* 暗色主题下覆盖 PrimeVue Accordion 的默认配色，并画小节左侧的虚线连接线（伪元素，UnoCSS 表达不了） */
:deep(.p-accordion .p-accordionpanel) {
  border: none;
}

:deep(.p-accordion .p-accordionheader) {
  padding: 0;
  color: var(--color-white);
  background: transparent;
  border: none;
}

:deep(.p-accordion .p-accordioncontent-content) {
  padding: 0 0 5px;
  background: transparent;
}

.catalogue-item {
  &::after {
    position: absolute;
    top: 21px;
    left: 7px;
    height: calc(100% - 2px);
    content: '';
    border-left: 1px dashed var(--color-dim-2);
  }

  &:last-child::after {
    display: none;
  }

  &:hover {
    color: var(--color-white);

    .chapter-badge {
      color: var(--color-font1);
      background: var(--color-white);
    }
  }

  &.play-act::after {
    border-color: var(--color-main);
  }

  .chapter-badge {
    display: inline-block;
    width: 32px;
    font-size: 12px;
    font-weight: 400;
    line-height: 16px;
    color: var(--color-font1);
    text-align: center;
    background: var(--color-ft1);
    border-radius: 2px;
  }

  &.play-act .chapter-badge {
    color: var(--color-white);
    background: var(--color-main);
  }
}
</style>
