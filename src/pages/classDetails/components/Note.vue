<script setup lang="ts">
/**
 * 笔记模块（迁移自 tj-protal/src/pages/classDetails/components/Note.vue）
 *
 * 只出现在「已登录 + 已报名」的课程详情里（由页面用 v-if 控制）。
 *
 * 与老项目的差异（都已确认过原因）：
 *   1. 点赞走 tj-remark 的 `POST /remark/v2/likes`（`bizType='NOTE'`）真实提交，
 *      不再只在本地翻转；列表加载后再用 `getLikedNoteIds` 批量校正一次点赞态。
 *      注意 `likedTimes` 后端尚未接入（恒为 null），所以只渲染点赞态、数量兜底成 0；
 *   2. 老项目切换小节时把 pageSize 改成 100，和分页器上的 10 冲突，这里统一成 10。
 */
import { computed, reactive } from 'vue'

import Paginator from 'primevue/paginator'
import Skeleton from 'primevue/skeleton'
import type { PageState } from 'primevue/paginator'
import { useRequest, useToggle } from 'vue-hooks-plus'

import { getClassChapter } from '@/api/classDetails'
import {
  delNote,
  getAllNotes,
  getLikedNoteIds,
  likeNote,
  notesGathers,
  unNotesGathers,
} from '@/api/notes'
import { sameId, unwrapData } from '@/api/types'
import type { Id } from '@/api/types'
import anonymityIcon from '@/assets/anonymity.png'
import AskChapterItems from '@/components/AskChapterItems.vue'
import Empty from '@/components/Empty.vue'
import type { ChapterFilterItem } from '@/components/types'
import type { NoteRecord } from '@/pages/classDetails/types/courseDetail'
import { useUserStore } from '@/stores/user'
import { getToast } from '@/utils/primevue-feedback'

const props = withDefaults(
  defineProps<{
    /** 课程 id（雪花号是字符串，所以是 Id；原样透传给接口，不要数值化） */
    id?: Id
  }>(),
  { id: 0 },
)

const userStore = useUserStore()

/** 小节筛选栏里「全部」项的哨兵值（老项目用的是 'all'） */
const ALL_CHAPTER = 'all'

/**
 * 列表查询参数（后端 NotePageQuery + PageQuery）。
 * `sectionId` 为 undefined 表示不按小节过滤（「全部」项），axios 会直接不传这个参数。
 */
const params = reactive({
  courseId: props.id,
  isAsc: true,
  pageNo: 1,
  pageSize: 10,
  sectionId: undefined as Id | undefined,
  sortBy: '',
  onlyMine: false,
})

/** 当前选中的 tab：all 全部笔记 / my 我的笔记 */
const [askType, { set: setAskType }] = useToggle<'all' | 'my'>('all')

/**
 * 小节筛选栏（第一项「全部」用 ALL_CHAPTER 哨兵值，转成参数时会被丢掉）。
 * 接口失败时 data 停在 undefined，这里自然只剩「全部」一项。
 */
const { data: chapterList, mutate: resetChapters } = useRequest(() => getClassChapter(props.id), {
  formatResult: unwrapData,
  onError: () => resetChapters(() => undefined),
})

const chapterData = computed<ChapterFilterItem[]>(() => [
  { id: ALL_CHAPTER, index: '全部' },
  ...(chapterList.value ?? []).map((item) => ({ id: item.id, index: item.index ?? item.name })),
])

/**
 * 用 tj-remark 的批量查询校正「我点过赞的笔记」。
 *
 * 为什么还要查一次：`liked` 虽然由分页接口带出来，但点赞的真正归属方是 tj-remark，
 * 批量比对一次可以避免两个服务状态不同步时渲染出错；失败就保留分页返回的状态。
 */
const syncLikedState = async (list: NoteRecord[]): Promise<void> => {
  if (list.length === 0) return
  try {
    const res = await getLikedNoteIds(list.map((item) => item.id))
    // 点赞接口回来的 id 可能是数字、本地的可能是字符串（雪花号），统一按字符串比对
    const likedIds = new Set((res?.data ?? []).map((id) => String(id)))
    list.forEach((item) => {
      item.liked = likedIds.has(String(item.id))
    })
  } catch {
    // 拦截器已统一提示；保留接口返回的点赞态
  }
}

/** 笔记列表（后端返回 PageDTO<NoteVO>，接口层已按真实结构声明） */
const {
  data: notePageData,
  loading,
  run: loadNotes,
  mutate: resetNotes,
} = useRequest(() => getAllNotes(params), {
  // 包一层箭头函数（而不是直接写 `formatResult: unwrapData`）：
  // 直接引用泛型函数时，只要同时传了 onSuccess，TData 就会退化成 `{}`
  formatResult: (res) => unwrapData(res),
  onSuccess: (page) => {
    void syncLikedState(page?.list ?? [])
  },
  // 失败时清掉旧列表，回到空状态（错误提示由拦截器统一负责）
  onError: () => resetNotes(() => undefined),
})

const noteList = computed<NoteRecord[]>(() => notePageData.value?.list ?? [])
const total = computed(() => notePageData.value?.total ?? 0)

/** 切换「全部笔记 / 我的笔记」 */
const askCheck = (type: 'all' | 'my'): void => {
  params.pageNo = 1
  params.pageSize = 10
  params.onlyMine = type === 'my'
  setAskType(type)
  loadNotes()
}

/** 切换小节（AskChapterItems 的载荷是 id）；「全部」项传哨兵值 → undefined（不按小节过滤） */
const checkChapter = (id: Id): void => {
  params.pageNo = 1
  params.sectionId = id === ALL_CHAPTER ? undefined : id
  loadNotes()
}

/** 分页：Paginator 的 page 从 0 开始，接口从 1 开始 */
const onPageChange = (event: PageState): void => {
  params.pageNo = event.page + 1
  params.pageSize = event.rows
  loadNotes()
}

/** 删除我的笔记：动作类请求（成功后刷新列表），直接调用接口即可 */
const delNoteHandle = async (id: Id): Promise<void> => {
  try {
    const res = await delNote(id)
    if (res?.code === 200) {
      getToast()?.add({
        severity: 'success',
        summary: '提示',
        detail: '笔记删除成功！',
        life: 3000,
      })
      loadNotes()
    }
  } catch {
    // 拦截器已统一提示
  }
}

/** 采集 / 取消采集：动作类请求（成功后改本地状态 / 刷新列表），直接调用接口即可 */
const gathersHandle = async (item: NoteRecord): Promise<void> => {
  const gathered = Boolean(item.isGathered)
  try {
    const res = gathered ? await unNotesGathers(item.id) : await notesGathers(item.id)
    if (res?.code === 200) {
      item.isGathered = !gathered
      // 采集后列表里会出现「已采集」状态的同一批数据，老项目采集成功后会重新拉取
      if (!gathered) loadNotes()
    }
  } catch {
    // 拦截器已统一提示
  }
}

/**
 * 点赞 / 取消点赞：真实调用 tj-remark 的点赞接口（`bizType='NOTE'`）。
 *
 * 不在本地加减 `likedTimes`：点赞数由后端异步聚合，而且后端目前还没接入该字段
 * （恒为 null，模板兜底成 0），本地加减只会显示一个假数字。
 */
const likedHandle = async (item: NoteRecord): Promise<void> => {
  const liked = !item.liked
  try {
    const res = await likeNote(item.id, liked)
    if (res?.code === 200) {
      item.liked = liked
    }
  } catch {
    // 拦截器已统一提示
  }
}

/**
 * 只有自己的笔记才显示删除。
 * `authorId` 与 store 里的用户 id 都可能是字符串（雪花号）或数字，用 sameId 比较。
 */
const isMine = (item: NoteRecord): boolean =>
  Boolean(userStore.userInfo.id) && sameId(userStore.userInfo.id, item.authorId)
</script>

<template>
  <div class="mb-20px bg-white pt-30px">
    <div class="fx-sb mb-20px">
      <div class="flex items-center">
        <span
          class="marg-rt-20 cursor-pointer rounded-20px px-20px py-5px"
          :class="askType === 'all' ? 'bg-ink text-14px font-600 text-white' : 'bt-grey2 text-16px'"
          @click="askCheck('all')"
        >
          全部笔记
        </span>
        <span
          class="cursor-pointer rounded-20px px-20px py-5px"
          :class="askType === 'my' ? 'bg-ink text-14px font-600 text-white' : 'bt-grey2 text-16px'"
          @click="askCheck('my')"
        >
          我的笔记
        </span>
      </div>
    </div>

    <AskChapterItems :data="chapterData" @check-chapter="checkChapter" />

    <div class="pt-20px">
      <template v-if="loading">
        <Skeleton height="70px" class="mb-10px" />
        <Skeleton height="70px" class="mb-10px" />
        <Skeleton height="70px" />
      </template>

      <template v-else-if="noteList.length > 0">
        <div v-for="item in noteList" :key="item.id" class="text-14px leading-40px">
          <div class="flex items-center leading-26px text-ink-3">
            <img
              :src="item.authorIcon || anonymityIcon"
              alt=""
              class="mr-10px h-26px w-26px rounded-full object-cover"
            />
            {{ item.authorName || '匿名用户' }}
          </div>

          <div class="ft-16 pl-36px">{{ item.content }}</div>

          <div
            class="fx-sb ml-36px w-[calc(100%_-_36px)] border-b border-solid border-surface-5 pb-20px text-ink-3"
          >
            <div>{{ item.createTime }}</div>
            <div class="flex cursor-pointer text-ink">
              <span v-if="isMine(item)" class="marg-rt-20" @click="delNoteHandle(item.id)">
                <i class="pi pi-trash mr-4px" /> 删除
              </span>
              <span v-else class="marg-rt-20" @click="gathersHandle(item)">
                <i class="pi pi-bookmark mr-4px" />
                {{ item.isGathered ? '已采集' : '采集' }}
              </span>
              <span :class="item.liked ? 'text-main' : ''" @click="likedHandle(item)">
                <i class="pi pi-thumbs-up mr-4px" /> 点赞 {{ item.likedTimes ?? 0 }}
              </span>
            </div>
          </div>
        </div>

        <div v-if="total > 10" class="flex justify-center pt-40px">
          <Paginator
            :first="(params.pageNo - 1) * params.pageSize"
            :rows="params.pageSize"
            :total-records="total"
            :rows-per-page-options="[10, 20, 50, 100]"
            template="CurrentPageReport PrevPageLink PageLinks NextPageLink RowsPerPageDropdown"
            @page="onPageChange"
          />
        </div>
      </template>

      <Empty v-else desc="还没有笔记，去学习页记一条吧～" />
    </div>
  </div>
</template>
