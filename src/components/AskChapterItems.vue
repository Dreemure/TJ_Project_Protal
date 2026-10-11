<script setup lang="ts">
/**
 * 章节筛选栏（迁移自 tj-protal/src/components/AskChapterItems.vue）
 *
 * 问答 / 笔记模块顶部的小节标签：默认只占一行，点「展开」后完整铺开。
 */
import { ref } from 'vue'

import { sameId } from '@/api/types'
import type { Id } from '@/api/types'
import iconOpen from '@/assets/icon_open.svg'
import type { ChapterFilterItem } from '@/components/types'

withDefaults(
  defineProps<{
    /** 小节列表，第一项通常是「全部」（id 为空串） */
    data?: ChapterFilterItem[]
  }>(),
  { data: () => [] },
)

const emit = defineEmits<{
  (e: 'checkCahpter', id: Id): void
  (e: 'checkChapter', id: Id): void
}>()

/** 当前选中的小节 id；空串表示「全部」，初始不高亮（与老项目一致） */
const actChapterId = ref<Id>('')
/** 是否展开：老项目默认收起成一行，所以初始 false（对应老代码里反着写的 isOpen=true） */
const expanded = ref(false)

const getAskHandle = (id: Id): void => {
  actChapterId.value = id
  // 老项目事件名拼写是 checkCahpter（typo），保留它以保证老页面写法可直接迁移；
  // 同时补发正确拼写的 checkChapter，新页面用哪个都能收到。
  emit('checkCahpter', id)
  emit('checkChapter', id)
}

const openHandle = (): void => {
  expanded.value = !expanded.value
}
</script>

<template>
  <div class="fx-sb leading-36px">
    <!-- 老项目用 left:-5px 抵消第一个标签的 margin，让文字与容器左边对齐 -->
    <div
      class="relative -left-5px flex flex-1 flex-wrap overflow-hidden transition-all duration-100"
      :class="expanded ? 'h-auto' : 'h-40px'"
    >
      <div
        v-for="item in data"
        :key="item.id"
        class="m-5px h-26px w-50px cur-pt rounded-4px border border-solid border-main text-center ft-14 leading-24px"
        :class="sameId(actChapterId, item.id) ? 'bg-main text-white' : 'text-main'"
        @click="getAskHandle(item.id)"
      >
        {{ item.index ?? item.name }}
      </div>
    </div>

    <div class="fx-al-ct shrink-0 cur-pt ft-14" @click="openHandle">
      {{ expanded ? '收起' : '展开' }}
      <img
        :src="iconOpen"
        alt=""
        class="relative top-3px ml-5px h-17px w-17px transition-transform duration-100"
        :class="expanded ? '' : 'rotate-180'"
      />
    </div>
  </div>
</template>
