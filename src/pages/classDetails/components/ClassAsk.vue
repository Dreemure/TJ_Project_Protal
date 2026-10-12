<script setup lang="ts">
/**
 * 问答模块（迁移自 tj-protal/src/pages/classDetails/components/ClassAsk.vue）
 *
 * 只出现在「已登录 + 已报名」的课程详情里（由页面用 v-if 控制）。
 * el-pagination → PrimeVue Paginator，el-message → getToast，路由换成新路径。
 */
import { computed, reactive } from 'vue'
import { useRouter } from 'vue-router'

import Paginator from 'primevue/paginator'
import Skeleton from 'primevue/skeleton'
import type { PageState } from 'primevue/paginator'
import { useRequest } from 'vue-hooks-plus'

import { delQuestions, getAskList, getClassChapter } from '@/api/classDetails'
import { sameId, unwrapData } from '@/api/types'
import type { Id } from '@/api/types'
import anonymityIcon from '@/assets/anonymity.png'
import AskChapterItems from '@/components/AskChapterItems.vue'
import Empty from '@/components/Empty.vue'
import type { ChapterFilterItem } from '@/components/types'
import type { AskRecord } from '@/pages/classDetails/types/courseDetail'
import { useUserStore } from '@/stores/user'
import { getToast } from '@/utils/primevue-feedback'
import type { PageDTO } from '@/api/types'
import type { CataSimpleInfoVO, Question } from '@/api/classDetails'

const props = withDefaults(
  defineProps<{
    /** 课程 id（雪花号是字符串，所以是 Id；原样透传给接口，不要数值化） */
    id?: Id
    /** 课程名称，提问时带给发布页 */
    title?: string
  }>(),
  { id: 0, title: '' },
)

const router = useRouter()
const userStore = useUserStore()

/**
 * 列表查询参数（后端 QuestionPageQuery + PageQuery）。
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

/**
 * 小节筛选栏：第一项「全部」对应空 sectionId；其余项展示 CataSimpleInfoVO.index（形如 1-1）。
 * 接口失败时 data 停在 undefined，这里自然只剩「全部」一项，列表仍可查询。
 */
const { data: chapterList, mutate: resetChapters } = useRequest(() => getClassChapter(props.id), {
  // 显式实例化泛型：打断 options → onError → mutate → 返回类型的循环推断，
  // 否则 tsgo 会把 data 推成 {}（见 docs/typescript-native-bridge.md 第 4 节）
  formatResult: unwrapData<CataSimpleInfoVO[]>,
  onError: () => resetChapters(() => undefined),
})

const chapterData = computed<ChapterFilterItem[]>(() => [
  { id: '', index: '全部' },
  ...(chapterList.value ?? []).map((item) => ({ id: item.id, index: item.index ?? item.name })),
])

/** 问答列表（后端返回 PageDTO<QuestionVO>，接口层已按真实结构声明） */
const {
  data: askPageData,
  loading,
  run: loadAskList,
  mutate: resetAskList,
} = useRequest(() => getAskList(params), {
  // 显式实例化泛型：打断 options → onError → mutate → 返回类型的循环推断，
  // 否则 tsgo 会把 data 推成 {}（见 docs/typescript-native-bridge.md 第 4 节）
  formatResult: unwrapData<PageDTO<Question>>,
  // 失败时清掉旧列表，回到空状态（错误提示由拦截器统一负责）
  onError: () => resetAskList(() => undefined),
})

const askList = computed<AskRecord[]>(() => askPageData.value?.list ?? [])
const total = computed(() => askPageData.value?.total ?? 0)

/** 切换「全部问答 / 我的问答」 */
const askCheck = (onlyMine: boolean): void => {
  params.pageNo = 1
  params.pageSize = 10
  params.onlyMine = onlyMine
  loadAskList()
}

/** 切换小节（AskChapterItems 的载荷是 id）；「全部」项传空串 → undefined（不按小节过滤） */
const checkChapter = (id: Id): void => {
  params.pageNo = 1
  params.sectionId = id === '' ? undefined : id
  loadAskList()
}

/** 分页：Paginator 的 page 从 0 开始，接口从 1 开始 */
const onPageChange = (event: PageState): void => {
  params.pageNo = event.page + 1
  params.pageSize = event.rows
  loadAskList()
}

/** 删除我的问题：动作类请求（成功后刷新列表），直接调用接口即可（老项目没有二次确认，保持一致） */
const delQuestionsHandle = async (id: Id): Promise<void> => {
  try {
    const res = await delQuestions(id)
    if (res?.code === 200) {
      getToast()?.add({
        severity: 'success',
        summary: '提示',
        detail: '问题删除成功！',
        life: 3000,
      })
      loadAskList()
    }
  } catch {
    // 拦截器已统一提示
  }
}

/** 去问答详情：新路径 /ask/askDetails（老项目是 /askDetails） */
const goDetails = (item: AskRecord): void => {
  router.push({
    path: '/ask/askDetails',
    query: { id: String(item.id), detailsId: String(props.id), name: props.title },
  })
}

/** 去发布问题 */
const goAsk = (): void => {
  router.push({ path: '/ask', query: { id: String(props.id), title: props.title } })
}

/** 去编辑问题（老项目带 type=edit + queryId） */
const goEdit = (item: AskRecord): void => {
  router.push({
    path: '/ask',
    query: { id: String(props.id), queryId: String(item.id), type: 'edit', title: item.title },
  })
}

/**
 * 只有自己提的问题才显示编辑/删除。
 *
 * `userId` 与 store 里的用户 id 都可能是字符串（雪花号）或数字（小 id），
 * 所以用 sameId 比较，不能直接 `===`。
 */
const isMine = (item: AskRecord): boolean =>
  Boolean(userStore.userInfo.id) && sameId(userStore.userInfo.id, item.userId)
</script>

<template>
  <div class="mb-20px bg-white pt-30px">
    <div class="fx-sb mb-20px max-md:(flex-wrap gap-y-10px)">
      <!--
        窄屏适配：原来这一行是「两个 chip（px-20px + mr-20）+ 右侧 103px 的提问按钮」，
        在 375px 屏上（.container 左右各 16px → 可用 343px）刚好挤爆。
        这里给 chip 容器加 `min-w-0` + `overflow-x-auto`：
        空间不够时**横向滚动**而不是撑破父容器；chip 自身 `shrink-0` 防止被压变形。
        （`min-w-0` 是关键：flex 子项默认 `min-width:auto`，不加它 overflow 不生效。）
      -->
      <div class="flex min-w-0 items-center overflow-x-auto whitespace-nowrap">
        <span
          class="marg-rt-20 shrink-0 cursor-pointer rounded-20px px-20px py-5px max-md:(mr-10 px-14)"
          :class="params.onlyMine ? 'bt-grey2 text-16px' : 'bg-ink text-14px font-600 text-white'"
          @click="askCheck(false)"
        >
          全部问答
        </span>
        <span
          class="shrink-0 cursor-pointer rounded-20px px-20px py-5px max-md:px-14"
          :class="params.onlyMine ? 'bg-ink text-14px font-600 text-white' : 'bt-grey2 text-16px'"
          @click="askCheck(true)"
        >
          我的问答
        </span>
      </div>

      <!-- 提问按钮：窄屏不再固定 103px（固定宽会和 chip 抢空间），改成按内容宽并禁止压缩 -->
      <div class="w-103px max-md:(w-auto shrink-0)">
        <span class="bt bt-round text-14px! leading-30px!" @click="goAsk">提问</span>
      </div>
    </div>

    <AskChapterItems :data="chapterData" @check-chapter="checkChapter" />

    <div class="pt-20px">
      <template v-if="loading">
        <Skeleton height="70px" class="mb-10px" />
        <Skeleton height="70px" class="mb-10px" />
        <Skeleton height="70px" />
      </template>

      <template v-else-if="askList.length > 0">
        <div v-for="item in askList" :key="item.id" class="text-14px leading-40px">
          <div class="flex items-center leading-26px text-ink-3">
            <img
              :src="item.userIcon || anonymityIcon"
              alt=""
              class="mr-10px h-26px w-26px rounded-full object-cover"
            />
            {{ item.userName || '匿名用户' }}
          </div>

          <div class="pl-36px">
            <div class="ft-16">{{ item.title }}</div>
            <div v-if="item.latestReplyContent" class="font-bt2" @click="goDetails(item)">
              最新【{{ item.latestReplyUser }}】的回答
            </div>
          </div>

          <div
            class="fx-sb ml-36px w-[calc(100%_-_36px)] border-b border-solid border-surface-5 pb-20px text-ink-3"
          >
            <div>{{ item.createTime }}</div>
            <div class="flex cursor-pointer text-ink">
              <span v-if="isMine(item)" class="font-bt2 marg-rt-20" @click="goEdit(item)">
                <i class="pi pi-pencil mr-4px" /> 编辑
              </span>
              <span
                v-if="isMine(item)"
                class="font-bt2 marg-rt-20"
                @click="delQuestionsHandle(item.id)"
              >
                <i class="pi pi-trash mr-4px" /> 删除
              </span>
              <span class="font-bt2" @click="goDetails(item)">
                <i class="pi pi-comment mr-4px" /> 回答 {{ item.answerTimes ?? 0 }}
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

      <Empty v-else desc="还没有人提问，快来抢沙发～" />
    </div>
  </div>
</template>
