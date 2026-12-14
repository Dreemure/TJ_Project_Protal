<script setup lang="ts">
/**
 * 消息中心（迁移自 tj-protal/src/pages/personal/myMessage.vue）。
 *
 * 老项目这一页只有一句「功能研发中, 敬请期待！！」，本次按迁移要求补全为：
 * 类型筛选（MESSAGE_TABS）+ 只看未读 + 未读标记 + 全部已读 + 分页。
 *
 * 数据来源是后端 `tj-message` 的 `UserInboxController`（`src/api/message.ts`）：
 *   - 列表：`getMessagePage({ type, read, pageNo, pageSize })` → `PageDTO<MessageVO>`；
 *   - 单条已读：`readMessage(id)`；全部已读：`readAllMessages()`；未读数：`getUnreadCount()`。
 * 列表与未读数都用于渲染，交给 `useRequest`；标记已读是动作类请求，直接调用接口。
 *
 * 三个契约细节：
 *   1. 通知类型来自 `user_inbox.type`：0 系统通知 / 1 笔记通知 / 2 问答通知 / 3 其它通知 / 4 私信
 *      —— 「系统通知」的 type 就是 0，所以「全部」标签的 id 用 `ALL_TAB_ID`（-1），不能用 0；
 *   2. 未读数归 `getUnreadCount()` 管，不再从当前页列表里数（分页后那样数出来的只是本页未读）；
 *   3. `MessageVO` 没有老占位数据里的 `link` 字段：跳转落点由后端 `bizType` / `bizId`
 *      两个字段决定（QA / COURSE / LEARNING / EXAM / ORDER，映射见 `BIZ_ROUTE`；`NOTE` 依然不在这里映射，原因见那里），
 *      字段缺失或不认识的类型时，点击的语义就只是「标记已读」，不做无目标的跳转。
 */
import Paginator from 'primevue/paginator'
import type { PageState } from 'primevue/paginator'
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'

import { useRequest } from 'vue-hooks-plus'

import { getMessagePage, getUnreadCount, readAllMessages, readMessage } from '@/api/message'
import type { MessageVO } from '@/api/message'
import { unwrapData } from '@/api/types'
import type { PageDTO } from '@/api/types'
import { usePageSeo } from '@/composables/usePageSeo'
import Empty from '@/components/Empty.vue'
import SkeletonList from '@/components/SkeletonList.vue'
import { getToast } from '@/utils/primevue-feedback'

import CardsTitle from './components/CardsTitle.vue'
import TableSwitch from './components/TableSwitch.vue'
import { PERSONAL_SEO } from './seo'
import { MESSAGE_TABS, MESSAGE_TYPE_TEXT } from './types/mymessage'
import type { MessageItem, MessageType } from './types/mymessage'

// SEO 文案集中在 ./seo.ts，页面只取自己那一份，避免 12 个页面重复维护同一套文案
const seo = PERSONAL_SEO.myMessage

// 个人中心属于受保护页面：不索引、不跟踪、不留快照
usePageSeo({
  title: seo.title,
  description: seo.description,
  canonicalPath: seo.path,
  indexing: 'protected',
})

const router = useRouter()

/** 「全部」标签的哨兵 id；type=0 是系统通知，不能拿 0 当全部 */
const ALL_TAB_ID = -1

/** 顶部 tab：把 MESSAGE_TABS 映射成 TableSwitch 需要的 { id, name } */
const tabs = computed(() =>
  MESSAGE_TABS.map((tab) => ({ id: tab.value ?? ALL_TAB_ID, name: tab.label })),
)

/** 当前类型筛选，undefined 表示全部；与消息接口的 `type` 参数一致 */
const typeFilter = ref<MessageType | undefined>(undefined)
const onlyUnread = ref(false)
const pageNo = ref(1)
const pageSize = ref(10)

/** 消息列表（服务端筛选 + 分页）；失败时清空，页面走 Empty 空状态 */
const { data, loading, refresh, mutate } = useRequest(
  () =>
    getMessagePage({
      type: typeFilter.value,
      // 勾选「只看未读」才传 read=false；不勾选时不传该条件（后端按「不过滤」处理）
      read: onlyUnread.value ? false : undefined,
      pageNo: pageNo.value,
      pageSize: pageSize.value,
    }),
  {
    // 分页返回是 `PageDTO<MessageVO>`；显式实例化泛型以打断
    // options → onError → mutate → useRequest 返回类型的循环推断（见 docs/typescript-native-bridge.md 第 4 节）
    formatResult: unwrapData<PageDTO<MessageVO>>,
    refreshDeps: [typeFilter, onlyUnread, pageNo, pageSize],
    onError: () => mutate(undefined),
  },
)

const messageList = computed<MessageItem[]>(() => data.value?.list ?? [])
const total = computed<number>(() => data.value?.total ?? 0)

/** 未读总数：走后端的 unread-count 接口，与列表分页无关 */
const {
  data: unreadData,
  refresh: refreshUnread,
  mutate: mutateUnread,
} = useRequest(() => getUnreadCount(), {
  // 显式实例化泛型：打断 options → onError → mutate → 返回类型的循环推断，
  // 否则 tsgo 会把 data 推成 {}（见 docs/typescript-native-bridge.md 第 4 节）
  formatResult: unwrapData<number>,
  onError: () => mutateUnread(undefined),
})
const unreadCount = computed<number>(() => unreadData.value ?? 0)

/** 切换类型 / 未读筛选后回到第一页，否则可能停在新条件下不存在的那一页 */
const changeType = (id: number): void => {
  typeFilter.value = id === ALL_TAB_ID ? undefined : (id as MessageType)
  pageNo.value = 1
}

watch(onlyUnread, () => {
  pageNo.value = 1
})

const onPage = (event: PageState): void => {
  pageNo.value = event.page + 1
  pageSize.value = event.rows
}

const typeLabel = (type: MessageType): string => MESSAGE_TYPE_TEXT[type] ?? '消息'

/** 类型标签配色：只取语义色，笔记通知用的浅蓝是设计稿里一次性的颜色 */
const TYPE_CLASS: Record<MessageType, string> = {
  0: 'bg-surface-3 text-ink-2',
  1: 'bg-[#ECF4FF] text-main',
  2: 'bg-danger-soft text-danger',
  3: 'bg-surface-3 text-success',
  4: 'bg-[#ECF4FF] text-ink-2',
}

/**
 * 业务类型 → 跳转落点。
 *
 * 取值来自后端 `user_inbox.biz_type`（`UserInboxDTO#bizType`），与后端 SDK 的
 * `InboxJumpType` 是一份契约（`QA` / `COURSE` / `LEARNING` / `EXAM` / `ORDER`），落点与各页面的 query 契约对齐：
 *   - `QA`       → `/ask/askDetails?id=<问题id>`（askDetails.vue 读 `query.id` 当问题 id）；
 *   - `COURSE`   → `/classDetails?id=<课程id>`（classDetails/index.vue 读 `query.id` 当课程 id）；
 *   - `LEARNING` → `/learning?id=<课程id>&sectionId=<小节id>`（learning/index.vue 读 `query.id`
 *                  当课程 id、`query.sectionId` 当小节；小节为空时它回退到"最近学习的小节"）；
 *   - `EXAM`     → `/personal/myExamDetails?id=<考试记录id>`（主观题人工批阅完成通知落点）；
 *   - `ORDER`    → `/personal/myOrderDetails?id=<订单id>`（订单支付成功、退款审批与退款到账通知落点）。
 *
 * ⚠️ **`NOTE` 依然不映射，而且不需要前端补这条映射**：笔记没有独立路由，而 `/learning?id=`
 *    读的是**课程 id** —— 笔记通知自带的 id 是笔记 id，直接映射 NOTE 就会落到「另一个课程」，
 *    比不跳更糟。现在的做法是**后端写入通知时就把落点翻译好**：`tj-remark` 的点赞链路会向
 *    `tj-learning` 要笔记的 `course_id` 与 `section_id`，把目标写成
 *    `(课程id, "LEARNING", 小节id)`，于是「笔记被赞」走的是下面 `LEARNING` 这条映射。
 *    只有当笔记拿不到所属课程时，后端才三个字段都不给，点击语义退化成「只标记已读」。
 *    ⚠️ 因此**不要**为了"让笔记通知能跳"在这里加 `NOTE: '/learning'`：那正是会跳错页的写法。
 *
 * 其它类型 / 缺字段 → 不跳转，只标记已读。
 */
const BIZ_ROUTE: Record<string, string> = {
  QA: '/ask/askDetails',
  COURSE: '/classDetails',
  LEARNING: '/learning',
  EXAM: '/personal/myExamDetails',
  ORDER: '/personal/myOrderDetails',
}

/**
 * 哪些落点需要把 `bizExt` 当作 `sectionId` 传给路由。
 *
 * 只有学习页要「课程 id + 小节 id」两个值才定位得准，而 `bizId` 只能装一个 ——
 * 第二个值由后端放在 `bizExt` 里带过来。其它落点（QA / COURSE）只认 `bizId`，
 * 忽略 `bizExt`，避免把无关的值拼进 query。
 */
const BIZ_EXT_AS_SECTION: ReadonlySet<string> = new Set(['LEARNING'])

/**
 * 点击消息：标记已读，并在能定位到业务时跳转过去。
 *
 * 跳转依据是后端 `user_inbox` 的 `biz_id` / `biz_type` 两列（`UserInboxDTO`）。
 * 写入方目前是 `tj-remark` 的点赞通知（`LikedRecordServiceRedisImpl#notifyContentOwner`）：
 * 它按内容类型给出可跳转的目标 —— 回答通知 `(问题id, "QA")`、
 * 笔记通知 `(课程id, "LEARNING", 小节id)`（第三个值走 `bizExt`）；
 * 其它来源（如系统通知）不填这几列，点击就只标记已读，属预期，不要为了「能跳到」去伪造数据。
 *
 * 规则：
 *   - 未读的仍然先 `readMessage(id)` 标记已读，并刷新列表与未读数（与原来一致）；
 *     已读的不重复发请求，但**跳转照常生效**（否则同一条消息点第二次就没反应了）；
 *   - 有 `bizType`（且认得）+ `bizId` 才跳转，其它情况只标记已读；
 *   - 路由 query 里的 id **必须原样传字符串**：bizId 是雪花号，
 *     `Number('1587999779978223618')` 会截断成另一个 id（规范 §12.2）。
 */
const openMessage = async (item: MessageItem): Promise<void> => {
  if (!item.read) {
    try {
      await readMessage(item.id)
      await Promise.all([refresh(), refreshUnread()])
    } catch {
      // 拦截器已统一 toast；标记失败不影响下面的跳转（导航才是点击的主诉求）
    }
  }

  const path = item.bizType ? BIZ_ROUTE[item.bizType] : undefined
  if (!path || item.bizId === undefined || item.bizId === null) return

  // id 只做字符串化，不做数值化：雪花号会被 Number() 截断
  const query: Record<string, string> = { id: String(item.bizId) }
  // 学习页要「课程id + 小节id」两个值才定位得准，第二个值由后端放在 bizExt 里
  if (item.bizExt && item.bizType && BIZ_EXT_AS_SECTION.has(item.bizType)) {
    query.sectionId = String(item.bizExt)
  }
  router.push({ path, query })
}

/** 全部已读提交标志：防重复点击（后端幂等，但没必要连点多次） */
const markingAll = ref(false)

const markAllRead = async (): Promise<void> => {
  if (markingAll.value || unreadCount.value === 0) return

  markingAll.value = true
  try {
    await readAllMessages()
    await Promise.all([refresh(), refreshUnread()])
    getToast()?.add({ severity: 'success', summary: '已全部标记为已读', life: 3000 })
  } catch {
    // 拦截器已统一 toast
  } finally {
    markingAll.value = false
  }
}
</script>

<template>
  <div id="personal_MyMessage">
    <div class="mb-20px rounded-8px bg-white px-30px pt-20px pb-30px max-md:(px-15px pb-20px)">
      <CardsTitle class="marg-bt-20" title="消息中心">
        <div class="flex items-center ft-14 max-md:(marg-bt-10 ft-12)">
          <span class="text-ink-3">
            未读 <em class="not-italic text-danger">{{ unreadCount }}</em> 条
          </span>
          <span
            class="ml-15px"
            :class="unreadCount === 0 ? 'cur-na text-ink-4' : 'font-bt'"
            @click="markAllRead"
          >
            全部已读
          </span>
        </div>
      </CardsTitle>

      <div class="flex flex-wrap items-center justify-between gap-y-12px">
        <TableSwitch :data="tabs" @change-table="changeType" />
        <!-- 只看未读：对应消息接口的 read=false 参数 -->
        <label class="flex cursor-pointer items-center ft-14 text-ink-3">
          <input v-model="onlyUnread" type="checkbox" class="mr-6px cursor-pointer" />
          只看未读
        </label>
      </div>

      <SkeletonList v-if="loading" variant="row" :count="5" />
      <div v-else-if="messageList.length === 0" class="py-40px">
        <Empty desc="暂无消息" />
      </div>

      <div v-else class="mt-10px">
        <div
          v-for="item in messageList"
          :key="item.id"
          class="flex cursor-pointer items-start border-b border-solid border-ink-5 py-15px last:border-b-0 hover:bg-surface-5"
          @click="openMessage(item)"
        >
          <!-- 未读标记 -->
          <span
            class="mr-10px mt-8px h-8px w-8px shrink-0 rounded-full"
            :class="item.read ? 'bg-transparent' : 'bg-danger'"
          />
          <div class="min-w-0 flex-1">
            <div class="flex items-start justify-between gap-10px max-md:flex-col max-md:gap-4px">
              <div class="flex min-w-0 items-center">
                <span
                  class="mr-8px shrink-0 rounded-2px px-6px ft-12 leading-18px"
                  :class="TYPE_CLASS[item.type]"
                >
                  {{ typeLabel(item.type) }}
                </span>
                <span
                  class="text-ellipsis-1 ft-16"
                  :class="item.read ? 'ft-wt-400 text-ink-2' : 'ft-wt-600 text-ink'"
                >
                  {{ item.title }}
                </span>
              </div>
              <span class="shrink-0 ft-12 text-ink-3">{{ item.createTime }}</span>
            </div>
            <div class="mt-6px text-ellipsis-2 ft-14 text-ink-3">{{ item.content }}</div>
            <div v-if="item.senderName" class="mt-4px ft-12 text-ink-3">
              来自：{{ item.senderName }}
            </div>
          </div>
        </div>

        <div v-if="total > 0" class="flex justify-center pd-tp-20">
          <Paginator
            :first="(pageNo - 1) * pageSize"
            :rows="pageSize"
            :total-records="total"
            :rows-per-page-options="[10, 20, 50]"
            current-page-report-template="共 {totalRecords} 条"
            template="CurrentPageReport RowsPerPageDropdown PrevPageLink PageLinks NextPageLink JumpToPageInput"
            @page="onPage"
          />
        </div>
      </div>
    </div>
  </div>
</template>
