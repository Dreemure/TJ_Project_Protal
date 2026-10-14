<script setup lang="ts">
import { computed, nextTick, onUnmounted, provide, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import dayjs from 'dayjs'

import { useBoolean, useInterval, useRequest } from 'vue-hooks-plus'

import { addPlayLog, getLearningClassDetails, getMediasSignature } from '@/api/class'
import { sameId, unwrapData } from '@/api/types'
import type { Id } from '@/api/types'
import btnBj from '@/assets/btn-bj.png'
import btnWd from '@/assets/btn-wd.png'
import iconBack from '@/assets/icon_back.png'
import Empty from '@/components/Empty.vue'
import TableSwitchBar from '@/components/TableSwitchBar.vue'
import type { TableSwitchItem } from '@/components/types'
import { usePageSeo } from '@/composables/usePageSeo'
import type {
  ChapterItem,
  CurrentPlayData,
  ExamInfo,
  LearningClassDetail,
  PlayHandlePayload,
  SectionItem,
} from '@/pages/learning/types/learning'
import { useDataCacheStore } from '@/stores/dataCache'
import { getConfirm, getToast } from '@/utils/primevue-feedback'

import Catalogue from './components/Catalogue.vue'
import Note from './components/Note.vue'
import Practise from './components/Practise.vue'
import Question from './components/Question.vue'

const route = useRoute()
const router = useRouter()
const dataCache = useDataCacheStore()

/**
 * 课程 id：契约是 `/learning?id=<课程id>`。
 *
 * id 是雪花号，后端保留了 `BrowserCompatible`，下发到前端就是**字符串**，
 * 所以必须原样保留、不要 `Number()`（会截断成另一门课）；取不到时是空串。
 */
const courseId = computed<Id>(() => {
  const raw = route.query.id
  return typeof raw === 'string' && raw !== '' ? raw : ''
})

/** 当前播放状态。类型上不再带 Record<string, never>，因为它是被就地修改的（SEO 读取方式不变） */
const currentPlayData = ref<CurrentPlayData>({
  courseId: courseId.value,
  sectionId: 0,
  sectionName: '',
  moment: 0,
  duration: 0,
})

// ===== 数据请求 =====
/**
 * 小节播放地址（带鉴权参数）。
 * 手动执行：首次进页面、切换小节时由业务流程调用；
 * 失败时把 data 清回 undefined，页面显示空状态（等价重构前的 `mediaUrl = ''`，避免继续播上一节）。
 */
const signatureRequest = useRequest((sectionId: Id) => getMediasSignature({ sectionId }), {
  manual: true,
  // 接口层的 VideoPlayVO 与页面 MediaSignature 同形，直接解包即可
  formatResult: (res) => unwrapData(res),
  onError: () => {
    // 拦截器已统一 toast；这里只需保证不崩
    signatureRequest.mutate(() => undefined)
  },
})
const { loading: signatureLoading } = signatureRequest

/** 当前小节的可播放地址；`data` 首屏是 undefined，沿用空字符串兜底 */
const mediaUrl = computed<string>(() => signatureRequest.data.value?.mediaUrl ?? '')

/**
 * 课程 + 目录 + 学习进度：原来在 onMounted 里无条件调用 → 默认自动执行。
 *
 * 要播放哪个小节：路由指定 > 最近学习 > 第一章第一节（老项目的选择顺序一致），
 * 由 `onSuccess` 里的 applyDetail 处理。
 */
const detailRequest = useRequest(() => getLearningClassDetails(courseId.value), {
  formatResult: (res) => unwrapData(res) as unknown as LearningClassDetail | undefined,
  onSuccess: (data) => {
    void applyDetail(data)
  },
  onError: () => {
    // 拦截器已统一提示，这里保证页面不白屏（data 停在 undefined，模板回落成空对象）
  },
})
const { loading: detailRequestLoading } = detailRequest

/** 课程信息；`data` 首屏是 undefined，沿用空对象兜底（模板读取方式不变） */
const learningClassDetails = computed<LearningClassDetail | Record<string, never>>(
  () => detailRequest.data.value ?? {},
)

/**
 * 课程信息是否加载中。
 * 老项目的 loading 一直持续到「取播放地址」也结束，所以这里把取签名的时间算进去，
 * 避免视频地址还没回来就先显示「当前小节暂不可播放」。
 */
const detailLoading = computed<boolean>(() => detailRequestLoading.value || signatureLoading.value)

// 学习页是登录后的受保护页面：noindex, nofollow, noarchive，
// 既不收录、也不跟踪链接、不留快照（robots 与 googlebot 由 usePageSeo 一并输出）。
// canonical 固定指向 /learning 入口，避免播放参数产生重复地址。
usePageSeo(() => {
  const courseName = learningClassDetails.value?.name || ''
  const sectionName = currentPlayData.value?.sectionName || ''

  // 标题只作为站内标签页显示用，不会被搜索引擎收录
  const title = sectionName ? `${sectionName} - 课程学习` : '课程学习'

  return {
    title,
    description: courseName
      ? `天机学堂《${courseName}》课程学习页面，包含视频播放、课程目录、问答与笔记功能。`
      : '天机学堂课程学习页面，包含视频播放、课程目录、问答与笔记功能。',
    canonicalPath: '/learning',
    indexing: 'protected',
  }
})

// ===== 页面状态 =====
/** 主区域：1 视频，2 练习/考试 */
const pageType = ref(1)
/** 当前 tab：1 目录，2 问答，3 笔记 */
const actId = ref(1)
/** 右侧栏是否收起（收起 / 展开就是 close / open 两个动作） */
const [panelClosed, { setTrue: close, setFalse: open }] = useBoolean(false)
/** 视频是否播放完毕（交给目录组件自动连播） */
const [finished, { setTrue: markFinished, setFalse: resetFinished }] = useBoolean(false)
/** 练习/考试入参 */
const examInfo = ref<ExamInfo>()
/** 当前播放位置（秒），新增笔记时记录 */
const currentPlayTime = ref(0)

const tableBar: TableSwitchItem[] = [
  { id: 1, name: '目录' },
  { id: 2, name: '问答' },
  { id: 3, name: '笔记' },
]

const videoRef = ref<HTMLVideoElement | null>(null)

/** 课程目录 */
const chapters = computed<ChapterItem[]>(() => learningClassDetails.value.chapters ?? [])

/**
 * 把当前播放数据交给子组件。
 * 老项目是从 dataCache 的 getCurrentPlayData 里取，新 store 没有这个 getter，
 * 所以改成 provide / inject（拿到的还是同一个响应式对象）。
 */
provide('currentPlayData', currentPlayData.value)

// ===== 播放进度上报 =====
/** 上报间隔（毫秒）：老项目 15 秒一次 */
const PLAY_LOG_INTERVAL = 15000

/**
 * 上报间隔。
 * `useInterval` 的 delay 为 `undefined` 时不起定时器，所以暂停 / 播完 / 返回上一页时置空即停；
 * 组件卸载时 hook 自己清理（等价重构前 onUnmounted 里的 clearInterval）。
 */
const logDelay = ref<number | undefined>(undefined)
/** 是否正在播放：避免 play 事件重复起表 */
let playing = false

/**
 * 上报播放进度；参数在调用时取，保证报的是最新进度。
 * 这是「上报」动作而不是「取数据来渲染」，所以直接调用接口，不走 `useRequest`。
 */
const addPlayLogHandle = async (): Promise<void> => {
  const { lessonId, sectionId, moment, duration } = currentPlayData.value
  if (!lessonId) return

  try {
    await addPlayLog({
      lessonId,
      sectionId,
      moment: Math.floor(Number(moment) || 0),
      duration: Math.floor(Number(duration) || 0),
      sectionType: 1,
      commitTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    })
  } catch {
    // 播放记录失败不打扰用户
  }
}

useInterval(() => {
  void addPlayLogHandle()
}, logDelay)

onUnmounted(() => {
  // 上报定时器由 useInterval 在卸载时自动清理，这里只需要停掉播放
  videoRef.value?.pause()
})

/**
 * 课程 + 目录 + 学习进度就绪后：回填「最近学习小节」，定位要播放的小节，
 * 取播放地址并同步缓存（对应重构前 loadClassDetail 的后半段）。
 *
 * 要播放哪个小节：路由指定 > 最近学习 > 第一章第一节（老项目的选择顺序一致）。
 */
const applyDetail = async (data: LearningClassDetail | undefined): Promise<void> => {
  if (!data) return

  // 小节映射，方便按 id 取
  const sectionMap = new Map<string, SectionItem>()
  ;(data.chapters ?? []).forEach((chapter) => {
    ;(chapter.sections ?? []).forEach((section) => {
      sectionMap.set(String(section.id), section)
    })
  })

  const wanted = String(route.query.sectionId ?? data.latestSectionId ?? '')
  const section = sectionMap.get(wanted) ?? (data.chapters ?? [])[0]?.sections?.[0]

  // 后端 CourseAndSectionVO 没有这两个字段，老项目也是前端算出来回填的
  data.latestSectionName = section?.name ?? ''
  data.latestSectionMoment = Number(section?.moment) || 0

  if (!section) return
  currentPlayData.value.sectionId = section.id
  currentPlayData.value.sectionName = section.name
  currentPlayData.value.moment = Number(section.moment) || 0
  currentPlayData.value.duration = Number(section.mediaDuration) || 0
  currentPlayData.value.type = section.type
  currentPlayData.value.lessonId = data.lessonId
  currentPlayTime.value = currentPlayData.value.moment

  await loadSignature(section.id)
  syncPlayCache()
}

/**
 * 取播放地址；拿不到时页面显示空状态而不是报错。
 * `runAsync` 在请求失败时会 reject，这里吞掉（错误提示由拦截器统一负责）。
 */
const loadSignature = async (sectionId: Id): Promise<void> => {
  try {
    await signatureRequest.runAsync(sectionId)
  } catch {
    // 拦截器已统一提示；onError 已把地址清空，页面走空状态
  }
}

/** 同步到 dataCache（老项目同样会往 store 里写一份当前播放数据） */
const syncPlayCache = (): void => {
  dataCache.setCurrentPlayData({ ...currentPlayData.value })
}

// ===== 原生 video 事件：替代老项目的 TCPlayer 回调 =====

/** 元数据就绪后跳到上次播放位置 */
const onLoadedMetadata = (): void => {
  const el = videoRef.value
  if (!el) return
  el.currentTime = Number(currentPlayData.value.moment) || 0
}

const onTimeUpdate = (): void => {
  const el = videoRef.value
  if (!el) return
  currentPlayData.value.moment = Math.floor(el.currentTime)
  currentPlayTime.value = currentPlayData.value.moment
}

const onPlay = (): void => {
  if (playing) return
  playing = true
  resetFinished()
  // 免费试看（没有课表 id）不记进度
  if (!currentPlayData.value.lessonId) return
  void addPlayLogHandle()
  logDelay.value = PLAY_LOG_INTERVAL
}

const onPause = (): void => {
  logDelay.value = undefined
  playing = false
  syncPlayCache()
}

const onEnded = (): void => {
  logDelay.value = undefined
  playing = false
  // 播放结束：交给目录组件连播下一节
  markFinished()
}

// ===== 交互 =====

/**
 * 目录 / 练习组件发来的播放事件。
 * tp：1 视频，2 练习，3 考试，9 从练习返回视频，0 本章学完。
 */
const playHadle = async (payload: PlayHandlePayload): Promise<void> => {
  const { item, tp } = payload
  const type = Number(tp)

  if (type === 0) {
    resetFinished()
    getToast()?.add({
      severity: 'success',
      summary: '提示',
      detail: '本章学习完毕，做做练习吧',
      life: 3000,
    })
    return
  }
  if (!item) return

  // 练习返回视频
  if (String(tp) === '9') {
    pageType.value = 1
    return
  }

  const prevSectionId = String(currentPlayData.value.sectionId)
  currentPlayData.value.sectionName = item.name
  currentPlayData.value.sectionId = item.id
  currentPlayData.value.moment = Number(item.moment) || 0
  currentPlayData.value.duration = Number(item.mediaDuration) || 0
  currentPlayData.value.type = item.type

  if (type === 1) {
    pageType.value = 1
    if (sameId(item.id, prevSectionId) && mediaUrl.value) {
      // 同一个小节：继续播，不重新取签名
      void videoRef.value?.play()
    } else {
      await loadSignature(item.id)
      await nextTick()
      videoRef.value?.play().catch(() => {
        // 浏览器可能拦截自动播放，交给用户点播放键
      })
    }
  } else if (type === 2 || type === 3) {
    videoRef.value?.pause()
    // 只有真正的「考试」（type 3）才提示只能考一次
    if (item.type !== 2) {
      getConfirm()?.require({
        message:
          '温馨提示：考试只能考一次，如果中途退出或未提交结果，将不会允许再次考试，确认考试请点击 继续考试',
        header: '确认考试',
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: '继续考试',
        rejectLabel: '等会再来',
        accept: () => startExaminationHandle(item),
        reject: () => {},
      })
    } else {
      startExaminationHandle(item)
    }
  }

  syncPlayCache()
}

/** 进入练习 / 考试 */
const startExaminationHandle = (item: SectionItem): void => {
  examInfo.value = {
    sectionId: item.id,
    // 小节 type 2 是视频（挂着的练习），3 是考试
    type: item.type === 3 ? 2 : 1,
    courseId: currentPlayData.value.courseId,
  }
  pageType.value = 2
}

/** 目录展开某个章：记下来给「新增笔记」用（chapterId 必填） */
const openCatalogue = (chapterId: Id): void => {
  currentPlayData.value.chapterId = chapterId
}

/** tab 切换 */
const changeTable = (id: number): void => {
  actId.value = id
}

/** 点封面回课程详情 */
const goCourseDetail = (): void => {
  const id = learningClassDetails.value.id
  if (!id) return
  router.push({ path: '/classDetails', query: { id: String(id) } })
}

/** 返回上一页并停掉心跳（等价重构前的 clearInterval） */
const goBack = (): void => {
  logDelay.value = undefined
  router.back()
}
</script>

<template>
  <!--
    ⚠️ 桌面端高度必须**减掉 header**，不能再写 `h-screen`。
    header 是 `sticky` 且仍占文档流（不像老项目那样是 absolute/fixed 浮层），
    而老项目 `/learning` 是**不带布局的全屏页**（路由上没有 Layout，100vh 从 y=0 开始）。
    迁到全局布局后页面顶部多出 header，继续按 100vh 排版会让整块面板整体下移一个
    header 的高度：`scrollY=0` 时只看到 0~100vh，面板底部 60px 落在视口外
    （实测改前：aside bottom = 1016，视口底 900）。

    用 `var(--header-height)`（= 60px，见 base.scss）而不是写死数字：
    头部高度只在一处维护，将来变了这里自动跟着走。

    ⚠️ 同时必须解除 `min-h-screen`（`md:min-h-0`）：min-height:100vh 会直接压过 height，
    只改 height 是看不到效果的（实测改前 min-height 就是 900px）。
  -->
  <div
    id="learning_Index"
    class="flex min-h-screen flex-col bg-[#1B2127] text-white md:h-[calc(100vh-var(--header-height))] md:min-h-0 md:flex-row"
  >
    <!-- 播放区 -->
    <div class="flex min-h-0 flex-1 flex-col md:h-[calc(100vh-var(--header-height))]">
      <div class="flex h-60px items-center bg-[#1D1D1D] leading-60px">
        <div class="flex cursor-pointer items-center" @click="goBack">
          <img :src="iconBack" alt="" class="my-8px h-44px w-44px" />
          <div>返回 <span class="text-[#979797]">|</span> {{ currentPlayData.sectionName }}</div>
        </div>
      </div>

      <div class="min-h-0 flex-1 bg-black max-md:flex-none">
        <div v-show="pageType === 1" class="h-full w-full max-md:h-auto">
          <video
            v-if="mediaUrl"
            ref="videoRef"
            :src="mediaUrl"
            class="h-full w-full max-md:aspect-video max-md:h-auto"
            controls
            autoplay
            preload="auto"
            @loadedmetadata="onLoadedMetadata"
            @timeupdate="onTimeUpdate"
            @play="onPlay"
            @pause="onPause"
            @ended="onEnded"
          ></video>

          <div v-else class="fx-cl-ct h-full max-md:h-200px">
            <Empty :type="true" :desc="detailLoading ? '视频加载中～' : '当前小节暂不可播放～'" />
          </div>
        </div>

        <Practise
          v-if="pageType === 2"
          :key="String(currentPlayData.sectionId)"
          :exam-info="examInfo"
          @play-hadle="playHadle"
        />
      </div>
    </div>

    <!-- 右侧：目录 / 问答 / 笔记（高度同上：必须减掉 header，理由见根节点上的注释） -->
    <aside
      class="relative w-full shrink-0 overflow-hidden bg-[#1B2127] transition-all duration-500 md:h-[calc(100vh-var(--header-height))] md:w-360px"
      :class="panelClosed ? 'max-md:hidden md:w-0 md:opacity-0' : ''"
    >
      <div
        class="absolute left-0 top-30px z-2 h-60px w-14px cursor-pointer rounded-r-10px bg-black text-center leading-60px text-dim-1 hover:text-white"
        @click="close"
      >
        <i class="iconfont zhy-a-shouqi2x relative text-12px" />
      </div>

      <div class="flex h-116px w-full bg-[#292F37] p-21px">
        <img
          :src="learningClassDetails.coverUrl"
          alt=""
          class="mr-21px h-73px w-130px shrink-0 cursor-pointer rounded-4px object-cover"
          @click="goCourseDetail"
        />
        <div class="min-w-0">
          <!--
            ⚠️ 必须带 `truncate`（= overflow:hidden + text-overflow:ellipsis + white-space:nowrap）。
            只有 `overflow-hidden` + 定高 `leading-40px` 的话，超长课程名会被**硬切**在半个字上
            （实测「Java 零基础入门到就业（含 SpringBoot…）」被切成 160px 高、
            容器只有 40px，`text-overflow` 是 `clip`）—— 看起来像坏掉，而不是"有意省略"。
          -->
          <div
            class="h-40px truncate font-600 leading-40px before:mr-6px before:inline-block before:h-13px before:w-3px before:rounded-2px before:bg-main before:align-middle before:content-['']"
          >
            {{ learningClassDetails.name }}
          </div>
          <div class="text-14px leading-24px text-ink-2">
            讲师 : {{ learningClassDetails.teacherName }}
          </div>
        </div>
      </div>

      <div class="flex h-[calc(100%-116px)] min-h-0 flex-col p-15px">
        <div class="px-10px">
          <TableSwitchBar :data="tableBar" @change-table="changeTable" />
        </div>

        <!-- 目录 -->
        <!--
          目录滚动区的高度由父级 flex 列分配（`flex-1` + `min-h-0`），**不要写 height**。
          这里原先有 `md:h-[calc(100vh-146px)]`，是**死声明**：`flex-1` 展开为 `flex: 1 1 0%`，
          flex-basis 一旦不是 `auto`，主轴尺寸就只由 flex 布局算，`height` 完全不参与 ——
          浏览器实测（1440×900）：声明值 754px（100vh-146），元素实际高 715px = 父级剩余空间。
          那个 146 也不是"60(旧导航行)+86"，而是老项目抄过来的**页面内部**偏移：
          老项目 `/learning` 没有布局（无 header），146 = 顶部课程信息块 116 + 外层 `p-15px`
          + 目录的 `mt-15px`。它本来就不含 header，所以既不该减 56，也不该按 header 去换算。
          删掉它不影响渲染（已实测：删前删后目录区矩形完全一致），留着只会让下一个人
          以为"高度是它管的"，一旦谁去掉 `flex-1` 就会突然生效并算错 116px + 24px。
        -->
        <div v-show="actId === 1" class="mt-15px min-h-0 flex-1 overflow-y-auto">
          <Catalogue
            :data="chapters"
            :play-id="String(currentPlayData.sectionId)"
            :finished="finished"
            @play-hadle="playHadle"
            @open-catalogue="openCatalogue"
          />
        </div>

        <!-- 问答 -->
        <div v-if="actId === 2" class="mt-15px min-h-0 flex-1">
          <Question />
        </div>

        <!-- 笔记 -->
        <div v-if="actId === 3" class="mt-15px min-h-0 flex-1">
          <Note :current-time="currentPlayTime" />
        </div>
      </div>
    </aside>

    <!-- 收起后的悬浮入口 -->
    <div
      v-show="panelClosed"
      class="fixed right-0 top-1/2 z-10 flex h-140px w-44px cursor-pointer flex-col items-center justify-center gap-4px rounded-l-18px bg-[#2E353F] text-dim-1"
      @click="open"
    >
      <div class="fx-cl-ct">
        <img :src="btnWd" alt="" class="mb-4px h-24px w-24px" />
        <p>问答</p>
      </div>
      <div class="fx-cl-ct">
        <img :src="btnBj" alt="" class="mb-4px h-24px w-24px" />
        <p>笔记</p>
      </div>
    </div>
  </div>
</template>
