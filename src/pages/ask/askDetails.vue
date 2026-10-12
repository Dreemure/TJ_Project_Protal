<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'

import Checkbox from 'primevue/checkbox'
import Dialog from 'primevue/dialog'
import Skeleton from 'primevue/skeleton'
import Textarea from 'primevue/textarea'
import { useBoolean, useRequest } from 'vue-hooks-plus'

import {
  LIKE_BIZ_TYPE,
  getQuestionsDetails,
  getReply,
  postAnswers,
  putLiked,
} from '@/api/classDetails'
import { sameId, unwrapData } from '@/api/types'
import type { Id } from '@/api/types'
import anonymityIcon from '@/assets/anonymity.png'
import Empty from '@/components/Empty.vue'
import { stripHtml, truncate } from '@/config/seo'
import { usePageSeo } from '@/composables/usePageSeo'
import type { AnswerItem, AskInfo, CommentPayload, ReplyItem } from '@/pages/ask/types/askDetail'
import { useUserStore } from '@/stores/user'
import { getToast } from '@/utils/primevue-feedback'

import RelatedQuestions from './components/RelatedQuestions.vue'
import ReplayForm from './components/ReplayForm.vue'
import type { Question } from '@/api/classDetails'

const route = useRoute()
const userStore = useUserStore()

/**
 * 问题 id：契约是 `/ask/askDetails?id=<问题id>`。
 *
 * id 是雪花号，后端保留了 `BrowserCompatible`，下发到前端就是**字符串**，
 * 所以原样保留、不 `Number()`（会截断成另一个问题）；取不到时是空串。
 */
const questionId = computed<Id>(() => {
  const raw = route.query.id
  return typeof raw === 'string' && raw !== '' ? raw : ''
})
/** 课程 id / 课程名：只用于右侧「相关问题」卡片带来的发布入口 */
const detailsId = computed(() => String(route.query.detailsId ?? ''))
const courseName = computed(() => String(route.query.name ?? ''))

/** 问题详情（接口层已按后端 QuestionVO 声明，字段与页面类型同形，无需再收窄） */
const {
  data: askDetailData,
  loading: askLoading,
  mutate: resetAskInfo,
} = useRequest(() => getQuestionsDetails(questionId.value), {
  // 显式实例化泛型：打断 options → onError → mutate → 返回类型的循环推断，
  // 否则 tsgo 会把 data 推成 {}（见 docs/typescript-native-bridge.md 第 4 节）
  formatResult: unwrapData<Question>,
  // 失败时清掉旧数据，页面回到「问题不存在」空状态（错误提示由拦截器统一负责）
  onError: () => resetAskInfo(() => undefined),
})

const askInfo = computed<AskInfo | null>(() => askDetailData.value ?? null)

const questionData = ref<AnswerItem[]>([])
const count = ref<number>(0)

/** 回答列表分页参数（后端字段是 pageNo / pageSize） */
const questParams = reactive({ pageNo: 1, pageSize: 10 })
const noMore = computed(() => questionData.value.length >= count.value)

/**
 * 回答列表；append 为 true 时接在后面（点「查看更多」）。
 *
 * 追加式列表没法只靠 hook 的 data 表达，所以这里保留 questionData / count 两个 ref，
 * 由 onSuccess / onError 维护 —— 请求生命周期（loading、成功、失败）都交给 useRequest。
 */
const { loading: answersLoading, run: loadAnswers } = useRequest(
  (append: boolean) =>
    getReply({
      questionId: questionId.value,
      pageNo: questParams.pageNo,
      pageSize: questParams.pageSize,
    }),
  {
    // 包一层箭头函数（而不是直接写 `formatResult: unwrapData`）：
    // 直接引用泛型函数时，只要同时传了 onSuccess，TData 就会退化成 `{}`
    formatResult: (res) => unwrapData(res),
    defaultParams: [false],
    onSuccess: (page, [append]) => {
      const list = page?.list ?? []
      questionData.value = append ? questionData.value.concat(list) : list
      count.value = page?.total ?? 0
    },
    onError: (_error, [append]) => {
      // 与老实现的 catch 分支一致：只有整页重新加载才清空，追加失败时保留已有列表
      if (append) return
      questionData.value = []
      count.value = 0
    },
  },
)

// ===== 回答 / 评论表单 =====
const description = ref('')
const anonymity = ref(false)
/** 老项目：内容非空才能点「回答」 */
const isSend = computed(() => description.value.trim() !== '')

/** 当前展开回复框的回答/评论 id */
const openReplyFormId = ref<Id>()
/** 一级回答（评论挂在它下面） */
const answerInfo = ref<AnswerItem | null>(null)
/** 被回复对象（一级回答或某条评论） */
const targetInfo = ref<AnswerItem | ReplyItem | null>(null)

// ===== 回复列表 =====
const replyData = ref<ReplyItem[]>([])
const replyCont = ref(0)
const replyParams = reactive({ pageNo: 1, pageSize: 5 })
/** 当前展开回复列表的一级回答 id */
const isReplay = ref<Id>()
const replyNoMore = computed(() => replyData.value.length >= replyCont.value)

/**
 * 回复列表：answerId 传了就查某条回答下的评论（manual：点「评论」时才拉）。
 * replyData / replyCont 同样是追加式列表，维护方式与回答列表一致。
 */
const { loading: replyLoading, run: loadReplies } = useRequest(
  (answerId: Id, append: boolean) =>
    getReply({
      answerId,
      pageNo: replyParams.pageNo,
      pageSize: replyParams.pageSize,
    }),
  {
    manual: true,
    formatResult: (res) => unwrapData(res),
    onSuccess: (page, [answerId, append]) => {
      const list = page?.list ?? []
      replyData.value = append ? replyData.value.concat(list) : list
      replyCont.value = page?.total ?? 0
      // 只有成功拿到数据才把回复列表展开到这条回答下面（与老实现一致）
      isReplay.value = answerId
    },
    onError: (_error, [, append]) => {
      if (append) return
      replyData.value = []
      replyCont.value = 0
    },
  },
)

/** 全部回复弹窗 */
const [dialogTableVisible, { setTrue: openReplyDialog, set: setDialogVisible }] = useBoolean(false)

/** 点击查看更多（老项目就是翻页后追加） */
const clickLoad = (): void => {
  questParams.pageNo += 1
  loadAnswers(true)
}

/** 弹窗里继续加载回复 */
const loadMoreReplies = (): void => {
  if (!isReplay.value) return
  replyParams.pageNo += 1
  loadReplies(isReplay.value, true)
}

/** 点「评论」：展开某条回答下的回复列表与回复框 */
const openReply = (item: AnswerItem): void => {
  if (sameId(item.id, isReplay.value) && sameId(openReplyFormId.value, item.id)) return
  replyParams.pageNo = 1
  loadReplies(item.id, false)
  replayHandle(item, true)
}

/**
 * 打开回复框。
 * @param item 被回复对象
 * @param isAnswer 是否是一级回答（是的话它同时是「评论挂在谁下面」的答案）
 */
const replayHandle = (item: AnswerItem | ReplyItem, isAnswer = false): void => {
  openReplyFormId.value = item.id
  targetInfo.value = item
  if (isAnswer) {
    // ReplyItem 是 AnswerItem 的超集，这里无需再断言
    answerInfo.value = item
  }
}

/** 提交一级回答：动作类请求（成功后刷新列表），直接调用接口即可 */
const submitAnswer = async (): Promise<void> => {
  if (!isSend.value || !askInfo.value) return
  try {
    const res = await postAnswers({
      questionId: askInfo.value.id,
      content: description.value,
      anonymity: anonymity.value,
    })
    if (res?.code === 200) {
      getToast()?.add({ severity: 'success', summary: '提示', detail: '回答成功！', life: 3000 })
      description.value = ''
      anonymity.value = false
      questParams.pageNo = 1
      loadAnswers(false)
    }
  } catch {
    // 拦截器已统一提示
  }
}

/** 子组件 ReplayForm 的回调：提交评论 / 回复（动作类请求，直接调用接口即可） */
const commentHandle = async (payload: CommentPayload): Promise<void> => {
  if (!askInfo.value) return
  try {
    // targetUserId 取被回复人；被回复人就是一级回答时，退回提问者
    const targetUserId = targetInfo.value?.userId ?? askInfo.value.userId
    const res = await postAnswers({
      questionId: askInfo.value.id,
      content: payload.content,
      anonymity: payload.anonymity,
      answerId: answerInfo.value?.id,
      targetReplyId: targetInfo.value?.id,
      targetUserId,
    })
    if (res?.code === 200) {
      getToast()?.add({ severity: 'success', summary: '提示', detail: '回复成功！', life: 3000 })
      openReplyFormId.value = undefined
      // 弹窗打开时刷新弹窗里的列表，否则刷新行内列表
      if (isReplay.value) {
        replyParams.pageNo = 1
        loadReplies(isReplay.value, false)
        loadAnswers(false)
      }
    }
  } catch {
    // 拦截器已统一提示
  }
}

/** 点赞回答 / 评论（同一个接口，用 liked 区分；`bizType` 问答固定 QA） */
const likedHandle = async (item: AnswerItem | ReplyItem): Promise<void> => {
  const liked = !item.liked
  try {
    const res = await putLiked({
      bizId: item.id,
      liked,
      bizType: LIKE_BIZ_TYPE.QA,
    })
    if (res?.code === 200) {
      item.liked = liked
      // 点赞数由后端异步聚合，这里只做乐观展示，兜底 0 避免 NaN
      const times = item.likedTimes ?? 0
      item.likedTimes = liked ? times + 1 : Math.max(0, times - 1)
    }
  } catch {
    // 拦截器已统一提示
  }
}

/** 头像兜底 */
const avatarOf = (icon?: string): string => icon || anonymityIcon

// 问答详情页：canonical 固定为真实的问答详情路由 /ask/askDetails（不是 /ask/:id），
// 索引策略用 dynamic —— 数据未就绪或内容质量不足时降级为 noindex, follow，
// 避免空页面 / 低质页面被收录。
usePageSeo(() => {
  // 数据未加载时，先不要索引空页面
  // 此时还没有问题标题和描述，索引空页面会产生低质收录
  if (!askInfo.value) {
    return {
      title: '问题详情',
      // 沿用原有的「天机学堂问答」后缀，明确这是问答内容页
      titleTemplate: '%s - 天机学堂问答 | 黑马程序员旗下IT职业教育',
      canonicalPath: '/ask/askDetails',
      indexing: 'dynamic',
      dynamicIndex: false,
    }
  }

  // 问题标题，兜底为“问题详情”
  const title = askInfo.value.title || '问题详情'

  // 问题描述：去掉 HTML 标签、合并连续空白、去首尾空格
  const rawDesc = stripHtml(askInfo.value.description)

  // meta description 截断到 140 字，避免过长
  const desc = truncate(rawDesc, 140)

  // 有回答或描述足够长才允许索引，避免低质页面被收录
  // askInfo.value.id 存在是前提；questionData 是当前加载的回答列表
  // rawDesc.length > 50 表示描述本身有一定信息量
  const shouldIndex = Boolean(
    askInfo.value.id && (questionData.value.length > 0 || rawDesc.length > 50),
  )

  // QAPage 结构化数据：告诉搜索引擎这是一个问答页面
  const qaPageJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'QAPage',
    // mainEntity 是页面核心实体，类型为 Question
    mainEntity: {
      '@type': 'Question',
      name: title, // 问题标题
      text: askInfo.value.description || '', // 问题正文
      answerCount: count.value, // 回答总数（来自 count，不是当前列表长度）
      dateCreated: askInfo.value.createTime, // 提问时间
      // 提问者：有用户名就用，否则标为匿名用户
      author: askInfo.value.userName
        ? { '@type': 'Person', name: askInfo.value.userName }
        : { '@type': 'Person', name: '匿名用户' },
      // suggestedAnswer：建议答案列表，取前 10 条避免 JSON-LD 过大
      suggestedAnswer: questionData.value.slice(0, 10).map((item) => ({
        '@type': 'Answer',
        text: item.content, // 回答内容
        dateCreated: item.createTime, // 回答时间
        upvoteCount: item.likedTimes || 0, // 点赞数
        // 回答者：有用户名就用，否则匿名
        author: item.userName
          ? { '@type': 'Person', name: item.userName }
          : { '@type': 'Person', name: '匿名用户' },
      })),
    },
  }

  return {
    // 标题只写问题标题，品牌后缀由 usePageSeo 的标题模板统一补齐；
    // 问答页用「天机学堂问答」后缀，与课程页区分开
    title,
    titleTemplate: '%s - 天机学堂问答 | 黑马程序员旗下IT职业教育',
    // 问题描述 + 品牌介绍，品牌介绍部分固定
    description: `${desc}。天机学堂是黑马程序员旗下的在线IT教育平台，问答社区覆盖Java、前端、Python、大数据、人工智能等热门技术，实战驱动，名师指导。`,
    canonicalPath: '/ask/askDetails',
    indexing: 'dynamic',
    dynamicIndex: shouldIndex,
    // 问答是内容型页面
    ogType: 'article',
    jsonLd: [qaPageJsonLd],
  }
})
</script>

<template>
  <div id="ask_askDetails" class="page-wrap">
    <div class="container">
      <div v-if="askLoading" class="flex flex-col gap-20px md:flex-row">
        <div class="min-w-0 flex-1">
          <Skeleton height="180px" border-radius="8px" class="mb-20px" />
          <Skeleton height="260px" border-radius="8px" />
        </div>
        <Skeleton height="240px" border-radius="8px" class="w-full md:w-344px" />
      </div>

      <div v-else-if="askInfo" class="flex flex-col gap-20px md:flex-row">
        <div class="min-w-0 flex-1">
          <!-- 问题主体 - start -->
          <div class="mb-20px rounded-8px bg-white px-30px py-20px text-14px max-md:px-15px">
            <div class="mb-10px flex items-center text-ink-3">
              <img
                :src="avatarOf(askInfo.userIcon)"
                alt=""
                class="mr-10px h-24px w-24px rounded-full object-cover"
              />
              {{ askInfo.userName || '匿名' }}
            </div>
            <div class="pl-34px leading-32px max-md:pl-0">
              <h1 class="ft-20 ft-wt-600">{{ askInfo.title }}</h1>
              <div class="ft-cl-des marg-bt-10">{{ askInfo.createTime }}</div>
              <div class="whitespace-pre-line">{{ askInfo.description }}</div>
            </div>
          </div>
          <!-- 问题主体 - end -->

          <!-- 我要回答 - start -->
          <div class="mb-20px rounded-8px bg-white px-30px py-20px text-14px max-md:px-15px">
            <div class="ft-20 ft-wt-600 marg-bt-20">我要回答</div>
            <div class="flex">
              <img
                :src="avatarOf(userStore.userInfo.icon)"
                alt=""
                class="mr-10px h-24px w-24px rounded-full object-cover"
              />
              <div class="min-w-0 flex-1">
                <Textarea
                  v-model="description"
                  :rows="11"
                  :maxlength="500"
                  placeholder="请发表高见"
                  class="w-full"
                />
                <small class="text-ink-3">{{ description.length }}/500</small>

                <div class="fx-sb mt-20px items-center gap-10px">
                  <div class="flex items-center gap-8px">
                    <Checkbox v-model="anonymity" binary input-id="answer-anonymity" />
                    <label for="answer-anonymity" class="cursor-pointer">匿名提问</label>
                  </div>
                  <div class="w-103px shrink-0">
                    <span
                      class="bt bt-round text-14px! leading-32px!"
                      :class="!isSend ? 'bg-ink-7! cursor-not-allowed!' : ''"
                      @click="submitAnswer"
                    >
                      回答
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <!-- 我要回答 - end -->

          <!-- 全部回答 - start -->
          <div class="mb-20px rounded-8px bg-white px-30px py-20px text-14px max-md:px-15px">
            <div class="ft-20 ft-wt-600 marg-bt-20">全部回答({{ count }})</div>

            <template v-if="answersLoading">
              <Skeleton height="90px" class="mb-15px" />
              <Skeleton height="90px" />
            </template>

            <template v-else-if="questionData.length > 0">
              <div v-for="item in questionData" :key="item.id">
                <div class="flex items-center">
                  <img
                    :src="avatarOf(item.userIcon)"
                    alt=""
                    class="mr-10px h-24px w-24px rounded-full object-cover"
                  />
                  <span class="ft-cl-des">{{ item.userName || '匿名' }}</span>
                </div>

                <div class="px-10px pb-20px pl-34px leading-24px max-md:pl-0">
                  <div class="marg-bt-10 whitespace-pre-line">{{ item.content }}</div>
                  <div class="fx-sb">
                    <div class="ft-cl-des">{{ item.createTime }}</div>
                    <div class="flex shrink-0 gap-10px">
                      <span class="cur-pt" @click="openReply(item)">
                        <i class="pi pi-comment mr-4px" /> 评论({{ item.replyTimes }})
                      </span>
                      <span
                        class="cur-pt"
                        :class="item.liked ? 'text-main' : ''"
                        @click="likedHandle(item)"
                      >
                        <i class="pi pi-thumbs-up mr-4px" /> 点赞({{ item.likedTimes }})
                      </span>
                    </div>
                  </div>
                </div>

                <!-- 插入回复框的位置 -->
                <ReplayForm
                  v-if="sameId(openReplyFormId, item.id)"
                  :key="`form-${item.id}`"
                  :name="item.userName || '匿名'"
                  @comment-handle="commentHandle"
                />

                <!-- 回复列表 -->
                <div v-show="sameId(isReplay, item.id)" class="pl-34px max-md:pl-0">
                  <div v-for="it in replyData" :key="it.id">
                    <div class="flex items-center">
                      <img
                        :src="avatarOf(it.userIcon)"
                        alt=""
                        class="mr-10px h-24px w-24px rounded-full object-cover"
                      />
                      <span class="ft-cl-des">
                        {{ it.userName || '匿名' }} 回复 {{ it.targetUserName || '匿名用户' }}
                      </span>
                    </div>

                    <div class="px-10px pb-20px pl-34px leading-24px max-md:pl-0">
                      <div class="marg-bt-10 whitespace-pre-line">{{ it.content }}</div>
                      <div class="fx-sb">
                        <div class="ft-cl-des">{{ it.createTime }}</div>
                        <div class="flex shrink-0 gap-10px">
                          <span class="cur-pt" @click="replayHandle(it)">
                            <i class="pi pi-comment mr-4px" /> 回复
                          </span>
                          <span
                            class="cur-pt"
                            :class="it.liked ? 'text-main' : ''"
                            @click="likedHandle(it)"
                          >
                            <i class="pi pi-thumbs-up mr-4px" /> 点赞 ({{ it.likedTimes }})
                          </span>
                        </div>
                      </div>
                    </div>

                    <ReplayForm
                      v-if="sameId(openReplyFormId, it.id)"
                      :key="`reply-form-${it.id}`"
                      :name="it.userName || '匿名'"
                      @comment-handle="commentHandle"
                    />
                  </div>

                  <div
                    v-if="replyCont > 5"
                    class="fx-ct cur-pt ft-14 ft-cl-des"
                    @click="openReplyDialog"
                  >
                    点击查看全部{{ replyCont }}条回复
                  </div>
                </div>
              </div>

              <p v-if="!noMore" class="fx-ct cur-pt ft-14 ft-cl-des" @click="clickLoad">
                点击查看更多
              </p>
              <p v-else class="fx-ct ft-14 ft-cl-des">没有更多了</p>
            </template>

            <Empty v-else desc="还没有人回答，快来抢首答～" />
          </div>
          <!-- 全部回答 - end -->
        </div>

        <!-- 相关问题（写死） -->
        <RelatedQuestions :id="detailsId" :title="courseName" />
      </div>

      <Empty v-else desc="问题不存在或已被删除～" />
    </div>

    <!-- 全部回复弹窗：useBoolean 返回只读 ref，所以用 :visible + @update:visible 代替 v-model:visible -->
    <Dialog
      :visible="dialogTableVisible"
      modal
      :draggable="false"
      :header="`全部回复(${replyCont})`"
      :style="{ width: '80vw' }"
      @update:visible="setDialogVisible"
    >
      <div class="h-[70vh] overflow-auto">
        <div v-for="it in replyData" :key="`dialog-${it.id}`">
          <div class="flex items-center">
            <img
              :src="avatarOf(it.userIcon)"
              alt=""
              class="mr-10px h-24px w-24px rounded-full object-cover"
            />
            <span class="ft-cl-des">
              {{ it.userName || '匿名' }} 回复 {{ it.targetUserName || '匿名用户' }}
            </span>
          </div>

          <div class="px-10px pb-20px pl-34px leading-24px max-md:pl-0">
            <div class="marg-bt-10 whitespace-pre-line">{{ it.content }}</div>
            <div class="fx-sb">
              <div class="ft-cl-des">{{ it.createTime }}</div>
              <div class="flex shrink-0 gap-10px">
                <span class="cur-pt" @click="replayHandle(it)">
                  <i class="pi pi-comment mr-4px" /> 评论{{ it.replyTimes }}
                </span>
                <span class="cur-pt" :class="it.liked ? 'text-main' : ''" @click="likedHandle(it)">
                  <i class="pi pi-thumbs-up mr-4px" /> 点赞 {{ it.likedTimes }}
                </span>
              </div>
            </div>
          </div>

          <ReplayForm
            v-if="sameId(openReplyFormId, it.id)"
            :key="`dialog-form-${it.id}`"
            :name="it.userName || '匿名'"
            @comment-handle="commentHandle"
          />
        </div>

        <p v-if="replyLoading" class="fx-ct ft-14 ft-cl-des">加载中...</p>
        <p v-else-if="!replyNoMore" class="fx-ct cur-pt ft-14 ft-cl-des" @click="loadMoreReplies">
          点击查看更多
        </p>
        <p v-else class="fx-ct ft-14 ft-cl-des">没有更多了</p>
      </div>
    </Dialog>
  </div>
</template>
