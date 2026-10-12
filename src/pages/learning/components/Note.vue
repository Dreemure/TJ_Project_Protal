<script setup lang="ts">
/**
 * 学习页笔记模块（迁移自 tj-protal/src/pages/learning/components/Note.vue）
 *
 * 修掉的老项目问题：
 *   1. 列表数据用 `ref({})` 存，模板里却判断 `noteListsDataes.length > 0`（对象没有 length），
 *      导致笔记列表永远不渲染 —— 改成数组；
 *   2. 取播放位置用的是 `currentPlayData.currentTime`，实际字段是 moment；
 *   3. 「取消采集」的分支里先 `return` 了，永远不会真正调用取消接口，还提示「该笔记已采集过了」；
 *   4. 时间用 `Math.trunc(秒/60)+':'+秒%60` 拼，65 秒会显示成 "1:5"。
 * 另外老项目用 dataCache 的 getCurrentPlayData（新 store 没有该 getter），改成 inject 实时值。
 *
 * 重构说明：列表请求交给 `useRequest`（小节变化用 `refreshDeps` 自动重取），
 * 保存 / 采集 / 删除都是动作类请求，直接调用接口即可。
 */
import { computed, inject, ref } from 'vue'

import { useRequest } from 'vue-hooks-plus'

import Checkbox from 'primevue/checkbox'
import Skeleton from 'primevue/skeleton'
import Textarea from 'primevue/textarea'

import {
  addNotes,
  delNote,
  getAllNotes,
  likeNote,
  notesGathers,
  unNotesGathers,
  updateNotes,
} from '@/api/notes'
import { sameId, unwrapData } from '@/api/types'
import type { Id } from '@/api/types'
import anonymityIcon from '@/assets/anonymity.png'
import Empty from '@/components/Empty.vue'
import type { NoteRecord } from '@/pages/classDetails/types/courseDetail'
import type { CurrentPlayData } from '@/pages/learning/types/learning'
import { useUserStore } from '@/stores/user'
import { getToast } from '@/utils/primevue-feedback'

const props = withDefaults(
  defineProps<{
    /** 当前播放位置（秒），新增笔记时记录 */
    currentTime?: number
  }>(),
  { currentTime: 0 },
)

const userStore = useUserStore()
const currentPlayData = inject<CurrentPlayData | undefined>('currentPlayData')

/** 1 我的笔记，2 全部笔记 */
const actIndex = ref(1)
/** 保存按钮是否可用 */
const isSend = computed(() => content.value.trim() !== '')

const content = ref('')
/** 是否私密（绑定在 Checkbox 的 v-model 上，不能用只读的 useBoolean） */
const isPrivate = ref(false)
/** 编辑中的笔记 id，为空表示新增 */
const editId = ref<Id>()

/** 当前小节 id：小节变化后要重新拉列表 */
const sectionId = computed<string>(() => String(currentPlayData?.sectionId ?? ''))

/**
 * 笔记列表。
 *
 * 老项目用 `watch(sectionId, loadNotes, { immediate: true })` 触发首次与切换小节的拉取，
 * 这里改成「默认自动执行 + refreshDeps 监听小节」；
 * 失败时把 data 清回 undefined，列表走空状态（等价重构前的 `list = []`）。
 */
const notesRequest = useRequest(
  () =>
    getAllNotes({
      isAsc: false,
      pageNo: 1,
      pageSize: 1000,
      // 未选中任何小节 / 没有课表时传 0：这是「查不到」的哨兵值，不是业务 id
      sectionId: currentPlayData?.sectionId ?? 0,
      courseId: currentPlayData?.courseId ?? 0,
      sortBy: '',
      onlyMine: actIndex.value === 1,
    }),
  {
    formatResult: (res) => unwrapData(res),
    refreshDeps: [sectionId],
    onError: () => {
      // 拦截器已统一提示
      notesRequest.mutate(() => undefined)
    },
  },
)
const { loading, refresh: refreshNotes } = notesRequest

/** 笔记列表；`data` 首屏是 undefined，沿用空数组兜底 */
const list = computed<NoteRecord[]>(() => {
  const page = notesRequest.data.value
  return Array.isArray(page?.list) ? page.list : []
})

/** 秒 → mm:ss */
const momentText = (seconds?: number): string => {
  const total = Math.max(0, Math.floor(Number(seconds) || 0))
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** 切换「我的笔记 / 全部笔记」：切换后重取列表（与重构前一致，点同一个 tab 也会重取） */
const activeHandle = (value: number): void => {
  actIndex.value = value
  refreshNotes()
}

/** 保存：编辑态走 updateNotes，否则新增（动作类请求，直接调用接口） */
const submitForm = async (): Promise<void> => {
  if (!isSend.value) return
  const base = {
    content: content.value,
    noteMoment: Math.floor(Number(props.currentTime) || 0),
    isPrivate: isPrivate.value,
    // 后端 NoteFormDTO 的这三个字段都是 @NotNull；id 原样传（雪花号是字符串，别数值化）
    courseId: currentPlayData?.courseId ?? 0,
    chapterId: currentPlayData?.chapterId ?? 0,
    sectionId: currentPlayData?.sectionId ?? 0,
  }
  try {
    const res = editId.value
      ? await updateNotes({ ...base, id: editId.value })
      : await addNotes(base)
    if (res?.code === 200) {
      content.value = ''
      isPrivate.value = false
      editId.value = undefined
      refreshNotes()
    }
  } catch {
    // 拦截器已统一提示
  }
}

/** 把笔记内容填进输入框，进入编辑态 */
const editNoteHandle = (item: NoteRecord): void => {
  content.value = item.content
  editId.value = item.id
}

/** 采集 / 取消采集（动作类请求，直接调用接口） */
const gathersHandle = async (item: NoteRecord): Promise<void> => {
  const gathered = Boolean(item.isGathered)
  try {
    const res = gathered ? await unNotesGathers(item.id) : await notesGathers(item.id)
    if (res?.code === 200) {
      item.isGathered = !gathered
      if (!gathered) {
        getToast()?.add({
          severity: 'success',
          summary: '提示',
          detail: '笔记采集成功！',
          life: 3000,
        })
        refreshNotes()
      }
    }
  } catch {
    // 拦截器已统一提示
  }
}

/** 删除我的笔记（动作类请求，直接调用接口） */
const delNoteHandle = async (item: NoteRecord): Promise<void> => {
  try {
    const res = await delNote(item.id)
    if (res?.code === 200) {
      getToast()?.add({ severity: 'success', summary: '提示', detail: '笔记删除成功', life: 3000 })
      refreshNotes()
    }
  } catch {
    // 拦截器已统一提示
  }
}

/**
 * 点赞 / 取消点赞（动作类请求，直接调用接口）。
 *
 * 真实契约是 tj-remark 的 `POST /remark/v2/likes`（`bizType='NOTE'`，用 `liked` 布尔区分点赞/取消），
 * 见 `@/api/notes` 的 `likeNote`。
 *
 * **为什么这里可以本地加减 `likedTimes`**：点赞数由 remark 的 `GetLikedTimes` 实时查
 * 点赞集合的基数（SCARD）返回 —— 点一下赞，真实值就是 +1，本地同步加减与后端一致。
 * （早期该字段后端恒为 null，那时本地加减会显示假数字，所以刻意不做；现在前提已经不成立。）
 */
const likedHandle = async (item: NoteRecord): Promise<void> => {
  const liked = !item.liked
  try {
    const res = await likeNote(item.id, liked)
    if (res?.code === 200) {
      item.liked = liked
      // 兜底 0 避免 NaN；取消点赞时不允许减到负数
      const times = item.likedTimes ?? 0
      item.likedTimes = liked ? times + 1 : Math.max(0, times - 1)
    }
  } catch {
    // 拦截器已统一提示
  }
}

/**
 * 只有自己的笔记才显示编辑/删除。
 * `authorId` 与 store 里的用户 id 都可能是字符串（雪花号）或数字，用 sameId 比较。
 */
const isMine = (item: NoteRecord): boolean =>
  Boolean(userStore.userInfo.id) && sameId(userStore.userInfo.id, item.authorId)
</script>

<template>
  <div class="flex h-full flex-col">
    <!-- 我的 / 全部 -->
    <div
      class="mx-auto my-10px mb-20px flex h-32px w-204px items-center rounded-16px border border-solid border-dim-1 text-center text-14px leading-32px text-dim-1"
    >
      <span
        class="fx-1 cursor-pointer"
        :class="actIndex === 1 ? 'text-white' : ''"
        @click="activeHandle(1)"
      >
        我的笔记
      </span>
      <span class="h-12px w-1px self-center bg-dim-1" />
      <span
        class="fx-1 cursor-pointer"
        :class="actIndex === 2 ? 'text-white' : ''"
        @click="activeHandle(2)"
      >
        全部笔记
      </span>
    </div>

    <div class="min-h-0 flex-1 overflow-y-auto max-md:h-[45vh]">
      <template v-if="loading">
        <Skeleton height="70px" class="mb-10px" />
        <Skeleton height="70px" class="mb-10px" />
        <Skeleton height="70px" />
      </template>

      <template v-else-if="list.length > 0">
        <div v-for="item in list" :key="item.id" class="text-14px leading-40px">
          <div class="fx-sb text-12px leading-20px text-ink-3">
            <div class="flex items-center text-white">
              <img
                :src="item.authorIcon || anonymityIcon"
                alt=""
                class="mr-10px h-20px w-20px rounded-full object-cover"
              />
              {{ item.authorName || '匿名' }}
            </div>
            <div class="flex items-center">
              <i class="iconfont zhy-a-icon-sp22x relative top-2px text-18px" />
              {{ momentText(item.noteMoment) }}
            </div>
          </div>

          <div class="text-dim-1">
            <div class="text-14px leading-24px">{{ item.content }}</div>
          </div>

          <div class="fx-sb border-b border-solid border-black pb-16px text-ink-3">
            <div class="text-dim-2">{{ item.createTime }}</div>
            <div class="flex cursor-pointer gap-10px text-dim-1">
              <span v-if="isMine(item)" @click="editNoteHandle(item)">
                <i class="iconfont zhy-a-icon-xiugai22x relative top-2px text-18px" /> 编辑
              </span>
              <span v-else @click="gathersHandle(item)">
                <i class="iconfont zhy-a-ico-caiji2x relative top-2px text-18px" />
                {{ item.isGathered ? '已采集' : '采集' }}
              </span>
              <!-- 点赞：学习页原先漏了这个入口（只能在课程详情页点赞），这里补齐 -->
              <span :class="item.liked ? 'text-main' : ''" @click="likedHandle(item)">
                <i class="pi pi-thumbs-up mr-4px" /> 点赞 {{ item.likedTimes ?? 0 }}
              </span>
              <span v-if="isMine(item)" @click="delNoteHandle(item)">
                <i class="iconfont zhy-a-icon-delete22x relative top-3px text-23px" /> 删除
              </span>
            </div>
          </div>
        </div>
      </template>

      <div v-else class="fx-cl-ct h-200px">
        <Empty :type="true" />
      </div>
    </div>

    <!-- 新增 / 编辑笔记 -->
    <div class="mt-10px bg-[#292F37] p-15px">
      <Textarea v-model="content" :rows="4" :maxlength="500" placeholder="请输入" class="w-full" />
      <div class="fx-sb mt-12px items-center gap-10px">
        <div class="flex items-center gap-8px">
          <Checkbox v-model="isPrivate" binary input-id="note-private" />
          <label for="note-private" class="cursor-pointer text-14px">私密</label>
        </div>
        <div class="w-80px shrink-0">
          <span
            class="bt bt-round text-14px! leading-28px!"
            :class="!isSend ? 'bg-ink-7! cursor-not-allowed!' : ''"
            @click="submitForm"
          >
            保存
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
