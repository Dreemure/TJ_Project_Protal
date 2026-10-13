<script setup lang="ts">
/**
 * 页面头部组件（迁移自 tj-protal/src/components/Header.vue）
 *
 * 桌面：logo | 分类下拉 | 搜索 | 购物车 | 学习中心 | 用户
 * 移动：logo | 汉堡菜单（抽屉里放搜索与导航）
 *
 * 请求 / 布尔状态按需交给 vue-hooks-plus（见迁移规范第 11 节）：
 * 三个下拉开关用 useBoolean，两份「取来渲染」的头部数据（课程分类、我正在学习）用 useRequest；
 * 用户信息属于「登录后按 token 换一次」的条件请求，结果只写 store，直接调接口即可。
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useBoolean, useRequest } from 'vue-hooks-plus'

import Drawer from 'primevue/drawer'

import { getClassCategorys, getMyLearning } from '@/api/class'
import type { LearningLessonVO } from '@/api/class'
import { unwrapData } from '@/api/types'
import type { Id } from '@/api/types'
import { getUserInfo, userLogout } from '@/api/user'
import defaultAvatar from '@/assets/icon.jpeg'
import ClassCategory from '@/components/ClassCategory.vue'
import HeaderSearch from '@/components/HeaderSearch.vue'
import type { CategoryNode } from '@/components/types'
import LanguageSwitch from '@/components/LanguageSwitch.vue'
import { useI18n } from '@/locales'
import { useDataCacheStore } from '@/stores/dataCache'
import { useUserStore } from '@/stores/user'
import { createAnimationScope, type AnimationScope } from '@/utils/animation'
import { getToast } from '@/utils/primevue-feedback'

// 类型安全的 useI18n（key 写错在编译期就会报错），统一从 @/locales 导入
const { t } = useI18n()

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const dataCache = useDataCacheStore()

/** 学习中心悬浮卡片的数据 */
interface LearningSummary {
  /** 在学课程总数 */
  count: number
  /** 课程 id（雪花号是字符串，所以是 Id；跳转时 String() 拼 query 即可） */
  courseId?: Id
  courseName?: string
  latestSectionName?: string
  /** 学习进度百分比（0~100） */
  percent: number
}

/** 学习中心数据的兜底值：请求失败 / 退出登录时用它 */
const EMPTY_LEARNING: LearningSummary = { count: 0, percent: 0 }

const input = ref('')
/**
 * 搜索框组件实例。
 *
 * <p>桌面端与移动端抽屉里各有一个，共用同一个 `input` 状态：路由变化时要**两个都**回填，
 * 所以用数组收集，而不是只留一个 ref（抽屉是 `v-if` 渲染的，窄屏下桌面那个根本不存在）。</p>
 */
const searchRefs = ref<InstanceType<typeof HeaderSearch>[]>([])
const setSearchRef = (el: unknown): void => {
  if (el) searchRefs.value.push(el as InstanceType<typeof HeaderSearch>)
}
/** 分类下拉是否展开 */
const [isShow, { setTrue: showCategoryPanel, setFalse: hideCategoryPanel }] = useBoolean(false)
/** 学习中心是否展开 */
const [learningShow, { setTrue: showLearning, setFalse: hideLearning }] = useBoolean(false)
/**
 * 移动端抽屉。
 *
 * `useBoolean` 返回的是 `Readonly<Ref<boolean>>`，不能用于 `v-model`，
 * 所以 Drawer 改成 `:visible` + `@update:visible`（行为与 v-model 完全一致）。
 */
const [mobileOpen, { setTrue: showMobile, setFalse: hideMobile, set: setMobileOpen }] =
  useBoolean(false)

const avatarUrl = ref(defaultAvatar)

const isLoggedIn = computed(() => userStore.isLogin())
const displayName = computed(() => userStore.userInfo.name || userStore.userInfo.username || '同学')

/** 老项目在首页与登录页不展示分类入口 */
const showCategory = computed(() => route.path !== '/main' && route.path !== '/login')

/**
 * 是否展示搜索的复合下拉（历史记录 + 热门搜索）。
 *
 * <p>只有首页开：B 站同样只在首页展开这个面板，别处顶栏搜索都是"直接跳结果页"。
 * 首页正是最需要"帮用户选词"的地方（用户还没有明确目标），
 * 而搜索结果页自带筛选区，再叠一层下拉会挡住结果。</p>
 */
const searchPanel = computed(() => route.path === '/main')

/**
 * 拉取用户信息：store 里有就直接用，没有就按 token 换一次。
 *
 * 这是「登录后按 token 换一次用户信息」的一次性条件请求：结果只写 store 与头像，
 * 请求自身的 data 没有任何模板 / computed 读它，不涉及 loading、重取，所以直接用接口调用，
 * 不套 `useRequest`。老项目只在 onBeforeMount 里换一次，登录态变化不重拉。
 */
const loadUser = async (): Promise<void> => {
  // 未登录、或 store 里已经有用户信息时都不发请求（老代码里的两个提前 return）
  if (!userStore.isLogin() || userStore.userInfo.id) return

  try {
    const info = unwrapData(await getUserInfo())
    if (!info) return
    userStore.setUserInfo(info)
    // 头像是 `icon`（`UserDetailVO`），不是老前端的 `avatar`
    avatarUrl.value = info.icon || defaultAvatar
  } catch {
    // 拦截器已统一提示，这里保持静默，避免首屏就弹错误
  }
}

/**
 * 拉取课程分类：优先用 dataCache 里缓存的，避免每次进页面都请求。
 * 命中缓存时不发请求（老代码 `cached.length > 0` 就 return 的分支）。
 */
const categoryRequest = useRequest(() => getClassCategorys(), {
  // 同上：带 onSuccess 时必须包一层箭头函数，否则 data 会退化成 `{}`
  formatResult: (res) => unwrapData(res),
  manual: true,
  onSuccess: (list) => {
    // CourseCategory 与 CategoryNode 结构一致（都带 children），可直接赋值
    dataCache.setCourseClassDataes(list ?? [])
  },
  onError: () => {
    // 拦截器已统一提示；分类拿不到时头部下拉走空状态
    categoryRequest.mutate(undefined)
  },
})
const { run: loadCategorys } = categoryRequest
/** 课程分类：缓存优先，其次用刚请求回来的数据；data 首屏是 undefined，沿用空数组兜底 */
const courseClass = computed<CategoryNode[]>(
  () => categoryRequest.data.value ?? dataCache.courseClassDataes,
)

/**
 * 拉取「我正在学习」。
 *
 * 接口返回的是**单个对象**（`LearningLessonVO`，没有在学课程时字段为空），
 * 不是数组 —— 老项目按数组写、由页面再兼容，这里直接按契约收敛成 LearningSummary。
 *
 * `ready` 绑定登录态：登录后 ready 由 false 变 true，hook 会自动补发请求，
 * 等价老代码里 `watch(isLoggedIn)` 的那次补拉（未登录时一次都不发）。
 */
const learningRequest = useRequest(() => getMyLearning(), {
  formatResult: (res) => normalizeLearning(unwrapData(res)),
  ready: computed(() => userStore.isLogin()),
  onError: () => {
    // 拦截器已统一提示；失败时回到「0 门课程」的兜底
    learningRequest.mutate(undefined)
  },
})
/** 学习中心数据；data 首屏是 undefined，沿用空对象兜底 */
const learning = computed<LearningSummary>(() => learningRequest.data.value ?? EMPTY_LEARNING)

// 老项目在 onBeforeMount 里拉这三份数据；这里只保留「什么时候发」：
// store 里已有用户信息就直接用头像，分类命中缓存就不请求
//（学习数据由上面 learningRequest 的 ready 自动管）。
if (userStore.userInfo.id) {
  avatarUrl.value = userStore.userInfo.icon || defaultAvatar
}
void loadUser()
if (dataCache.courseClassDataes.length === 0) loadCategorys()

/**
 * 把接口返回的课表对象收敛成 LearningSummary。
 *
 * 后端不返回进度百分比：用 `learnedSections / sections` 现算（与老项目的算法一致）。
 */
const normalizeLearning = (raw: LearningLessonVO | undefined): LearningSummary => {
  if (!raw) return EMPTY_LEARNING

  const sections = raw.sections ?? 0
  const learned = raw.learnedSections ?? 0
  return {
    count: raw.courseAmount ?? 0,
    courseId: raw.courseId || undefined,
    courseName: raw.courseName || undefined,
    latestSectionName: raw.latestSectionName || undefined,
    percent: sections > 0 ? Math.round((learned * 100) / sections) : 0,
  }
}

/** 头像加载失败时回退到默认图 */
const onAvatarError = (): void => {
  avatarUrl.value = defaultAvatar
}

/** 继续学习 */
const continueLearning = (): void => {
  if (!learning.value.courseId) return
  router.push({ path: '/learning', query: { id: String(learning.value.courseId) } })
}

/**
 * 搜索：`HeaderSearch` 已经做过"空关键词直接返回"和去空格，并按候选词 / 输入内容把
 * 关键词抛上来，这里只负责跳转。
 */
const searchHandle = (keyword: string): void => {
  const trimmed = keyword.trim()
  if (!trimmed) {
    getToast()?.add({
      severity: 'error',
      summary: t('common.tip'),
      detail: t('header.searchRequired'),
      life: 3000,
    })
    return
  }
  dataCache.setSearchKey(trimmed)
  hideMobile()
  void router.push({ path: '/classSearch', query: { key: trimmed } })
}

/** 移动端抽屉内跳转后关闭抽屉 */
const go = (path: string): void => {
  hideMobile()
  router.push(path)
}

/**
 * 退出登录。
 *
 * 必须先调后端 `userLogout()`：后端把 refresh token 放在 **HttpOnly Cookie** 里，
 * 并在 Redis 里记了它的 JTI。只清本地 store 的话 Cookie 还在，
 * `utils/request.ts` 的 401 分支会拿这个 Cookie 静默刷新 —— 表现为「退出后又自己登回去了」。
 * 调用失败也要继续本地登出（网络不通时不能把用户卡在登录态），与 LeftNav 的处理保持一致。
 */
const logoutHandle = async (): Promise<void> => {
  hideMobile()
  try {
    await userLogout()
  } catch {
    // 拦截器已统一提示；这里只保证本地一定能退出
  }
  userStore.logout()
  // 老代码在这里把 learning 置空；data 清掉后由 learning 的空对象兜底
  learningRequest.mutate(undefined)
  void router.push('/login')
}

// 路由变化时同步搜索框：不在搜索页就清空，在搜索页则回填缓存的关键词
watch(
  () => route.path,
  (path) => {
    if (path === '/classSearch') {
      input.value = dataCache.searchKey
    } else {
      input.value = ''
    }
    // 从其它页面进入时，若 URL 带了 key 也回填
    const key = route.query.key
    if (typeof key === 'string' && key) {
      input.value = key
    }
  },
  { immediate: true },
)

// ============================================================
//  头部的鼠标视差（"差分"效果）
// ============================================================

/**
 * <h3>这是什么效果</h3>
 * <p>头部比导航栏本身更高，多出来的那一层放若干装饰元素（光斑 / 点阵 / 圆环 / 小色块）。
 * 鼠标在头部里移动时，这些元素**按各自的"景深"以不同幅度跟着动** ——
 * 近的动得多、远的动得少，于是它们之间产生**相对位移**（这就是"差分"）。
 * 单看每个元素都只是平移，但它们错开之后就形成了层次感。</p>
 *
 * <h3>几个刻意的取舍</h3>
 * <ul>
 *   <li><b>不用 GSAP tween，用 rAF + 缓动逼近</b>：鼠标每动一下就建一个 tween 会产生
 *       大量短命对象，快速划动时容易堆起来。改成"目标值 + 每帧逼近"，只写 `gsap.set`，
 *       开销恒定且**跟手带一点拖尾**（更有质感）。</li>
 *   <li><b>追平就停</b>：`Math.abs(tx - cx)` 收敛到阈值以下就退出 rAF，
 *       不做常驻循环 —— 静止时一个字节的 CPU 都不该占。</li>
 *   <li><b>装饰层 `pointer-events: none`</b>：它盖在导航栏下面（z-index 更低），
 *       绝不拦截点击。</li>
 *   <li><b>不用 `overflow: hidden` 裁头部</b>：头部里有分类下拉与学习中心两个**浮层**，
 *       它们是 `absolute` 且超出头部边界（`top-50px`）。在 header 上裁会把浮层一起裁掉 ——
 *       这是个很隐蔽的破坏。裁剪只加在装饰层自己身上。</li>
 *   <li><b>滚动后收起</b>：头部是 `sticky top-0`，永久多占 56px 会压缩正文可视区。
 *       滚过 64px 就把装饰层收掉、回到 60px，兼顾"好看"与"不碍事"（代价是正文会跟着上移 56px，见样式块里的说明）。</li>
 * </ul>
 */

/** 视差容器（同时是 GSAP 作用域根） */
const headerRef = ref<HTMLElement | null>(null)
/** 是否已滚动（收起态） */
const isCompact = ref(false)

let scope: AnimationScope | null = null
/** 带 `data-depth` 的装饰元素 */
let decorEls: HTMLElement[] = []
let rafId = 0
/** 归一化目标位移（-1~1，鼠标位置映射而来） */
let tx = 0
let ty = 0
/** 缓动后的当前值（逼近 tx/ty，产生拖尾） */
let cx = 0
let cy = 0

/** 深度 1 的元素在满偏时的位移（px）。横向比纵向大，因为头部是扁的 */
const AMP_X = 30
const AMP_Y = 16
/** 每帧逼近比例。0.12 在 60fps 下约 0.2s 追平 —— 再大就"贴脸"、再小就"发飘" */
const FOLLOW = 0.12
/** 收敛阈值：低于它就不再排帧 */
const EPSILON = 0.002

const tick = (): void => {
  rafId = 0
  if (!scope) return
  cx += (tx - cx) * FOLLOW
  cy += (ty - cy) * FOLLOW
  for (const el of decorEls) {
    const depth = Number(el.dataset.depth ?? '1')
    scope.gsap.set(el, { x: -cx * AMP_X * depth, y: -cy * AMP_Y * depth })
  }
  if (Math.abs(tx - cx) > EPSILON || Math.abs(ty - cy) > EPSILON) {
    rafId = requestAnimationFrame(tick)
  }
}

const scheduleTick = (): void => {
  if (!rafId) rafId = requestAnimationFrame(tick)
}

const onPointerMove = (event: PointerEvent): void => {
  const el = headerRef.value
  // 减弱动效时整个跳过：装饰元素静止在 CSS 终态，不影响任何功能
  if (!el || !scope || scope.reduced) return
  const rect = el.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return
  // 映射到 -1~1：鼠标在左半边为负、右半边为正；中心为 0
  tx = ((event.clientX - rect.left) / rect.width) * 2 - 1
  ty = ((event.clientY - rect.top) / rect.height) * 2 - 1
  scheduleTick()
}

/**
 * 鼠标离开头部时**回正**，而不是停在偏移位置。
 *
 * <p>不回正的话，快速把鼠标甩出头部会让装饰层"歪着卡住" ——
 * 下次进来时看起来像是它自己漂移了。</p>
 */
const onPointerLeave = (): void => {
  tx = 0
  ty = 0
  scheduleTick()
}

/**
 * 滚动到一定程度就收起装饰层（头部回到 60px）。
 *
 * <p>阈值取 64px：越接近 0 越容易在"刚滚一点点"时触发，
 * 而那时用户对 56px 的正文位移最敏感（详见样式块里的取舍说明）。</p>
 */
const COLLAPSE_AT = 64
const onScroll = (): void => {
  isCompact.value = window.scrollY > COLLAPSE_AT
}

onMounted(async () => {
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })

  scope = await createAnimationScope(headerRef.value)
  // await 期间组件可能已被卸载
  if (!scope) {
    window.removeEventListener('scroll', onScroll)
    return
  }
  scope.addCleanup(() => window.removeEventListener('scroll', onScroll))
  scope.addCleanup(() => {
    if (rafId) cancelAnimationFrame(rafId)
    rafId = 0
  })

  decorEls = Array.from(headerRef.value?.querySelectorAll<HTMLElement>('[data-depth]') ?? [])
  // 静态旋转交给 GSAP 一次性设定：GSAP 会整体接管 transform，
  // 如果旋转写在 CSS 里，第一次 set(x/y) 就会把它覆盖掉
  for (const el of decorEls) {
    const rotate = Number(el.dataset.rotate ?? '0')
    if (rotate) scope.gsap.set(el, { rotation: rotate })
  }
})

onBeforeUnmount(() => {
  // 幂等：onMounted 的早退分支与这里都可能会清，重复清没有副作用
  window.removeEventListener('scroll', onScroll)
  if (rafId) cancelAnimationFrame(rafId)
  rafId = 0
  scope?.revert()
  scope = null
})
</script>

<template>
  <!--
    ⚠️ 这里**不能**加 `overflow-hidden`：头部里的「分类」与「学习中心」是 absolute 浮层，
    会超出头部边界（top-50px / top-45px）。在 header 上裁会把它们的下半截切掉。
    需要裁剪的是装饰层自己（见 .header-decor）。
  -->
  <header
    ref="headerRef"
    class="site-header sticky top-0 z-50 w-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.06)]"
    :class="{ 'is-compact': isCompact }"
    @pointermove="onPointerMove"
    @pointerleave="onPointerLeave"
  >
    <!--
      装饰层：纯视觉，不承载任何信息与交互。
      `data-depth` 决定它在视差里"离得多近"（越大动得越多）；
      `data-rotate` 是初始旋转角（由 GSAP 写入，不写在 CSS 里，否则会被 set(x/y) 覆盖）。
    -->
    <div class="header-decor" aria-hidden="true">
      <span class="decor decor--blob1" data-depth="0.45" />
      <span class="decor decor--blob2" data-depth="0.72" />
      <span class="decor decor--grid" data-depth="0.25" />
      <span class="decor decor--ring" data-depth="1.5" />
      <span class="decor decor--square" data-depth="1.85" data-rotate="18" />
      <span class="decor decor--dot1" data-depth="2.1" />
      <span class="decor decor--dot2" data-depth="1.25" />
      <span class="decor decor--dot3" data-depth="1.7" />
    </div>

    <div class="container relative z-1 flex h-60px items-center gap-20px">
      <!-- logo -->
      <router-link to="/main" class="shrink-0">
        <img src="@/assets/logo.png" alt="天机学堂" class="h-40px w-132px object-contain" />
      </router-link>

      <!-- 头部分类（桌面端悬浮展开） -->
      <div
        v-if="showCategory"
        class="relative hidden shrink-0 md:block"
        @mouseenter="showCategoryPanel"
        @mouseleave="hideCategoryPanel"
      >
        <div class="flex cursor-pointer items-center text-14px font-bt2">
          <i class="iconfont zhy-icon_fenlei_nor mr-5px text-24px" />
          分类
        </div>
        <div v-show="isShow" class="absolute left-0 top-50px z-999">
          <ClassCategory :data="courseClass" type="float" />
        </div>
      </div>

      <!-- 搜索（桌面端）：首页带复合下拉，其余页面只做跳转 -->
      <div class="hidden min-w-0 flex-1 justify-center md:flex">
        <div class="relative w-427px max-w-full">
          <HeaderSearch
            :ref="setSearchRef"
            v-model="input"
            :placeholder="t('header.searchPlaceholder')"
            :panel="searchPanel"
            @search="searchHandle"
          />
        </div>
      </div>

      <!-- 右侧操作区 -->
      <div class="ml-auto flex shrink-0 items-center gap-16px md:gap-20px">
        <!-- 语言切换：桌面端常驻；移动端在抽屉里也放一个（否则窄屏切不了语言） -->
        <LanguageSwitch class="hidden md:flex" />
        <!-- 购物车 -->
        <div
          v-if="isLoggedIn"
          class="hidden cursor-pointer items-center text-14px font-bt2 md:flex"
          @click="router.push('/pay/carts')"
        >
          <i class="iconfont mr-6px text-24px">&#xe6f3;</i>
          {{ t('header.cart') }}
        </div>

        <!-- 学习中心（桌面端悬浮） -->
        <div
          v-if="isLoggedIn"
          class="relative hidden md:block"
          @mouseenter="showLearning"
          @mouseleave="hideLearning"
        >
          <span
            class="cursor-pointer py-27px text-14px font-bt2"
            @click="router.push('/personal/myClass')"
          >
            {{ t('header.learningCenter') }}
          </span>

          <div
            v-show="learningShow && learning.count > 0"
            class="absolute left-[-40px] top-45px z-999 w-330px rounded-8px bg-white shadow-[0_4px_6px_2px_rgba(108,112,118,0.17)]"
            @mouseenter="showLearning"
            @mouseleave="hideLearning"
          >
            <div class="absolute -top-5px left-[43%] -z-1 h-15px w-15px rotate-45 bg-white" />
            <div class="flex border-b border-solid border-[#EEEEEE] p-20px leading-40px">
              <em class="mr-4px text-28px font-600 not-italic text-main">
                {{ learning.count }}
              </em>
              {{ t('header.courseCount', { count: learning.count }) }}
            </div>
            <div v-if="learning.courseId" class="p-13px pt-13px text-14px leading-28px text-ink-3">
              <div class="fx-sb">
                <span>{{ t('header.studying') }}</span>
                <div class="flex">
                  <span
                    class="bt h-28px leading-28px! px-10px! text-12px!"
                    @click="continueLearning"
                  >
                    {{ t('header.continueLearning') }}
                  </span>
                  <span
                    class="bt bt-grey1 ml-10px h-28px leading-28px! px-10px! text-12px!"
                    @click="router.push('/personal/myClass')"
                  >
                    全部课程
                  </span>
                </div>
              </div>
              <div class="truncate text-14px font-600 leading-28px text-ink">
                {{ learning.courseName }}
              </div>
              <div class="fx-sb">
                <span class="truncate">{{ learning.latestSectionName || '继续上次进度' }}</span>
                <i class="not-italic text-ink-3">{{ learning.percent }}%</i>
              </div>
            </div>
          </div>
        </div>

        <!-- 用户信息 / 登录注册 -->
        <div v-if="isLoggedIn" class="flex items-center">
          <img
            :src="avatarUrl"
            alt=""
            class="mr-10px h-30px w-30px rounded-full object-cover"
            @error="onAvatarError"
          />
          <div class="max-w-90px truncate text-14px">{{ displayName }}</div>
        </div>
        <div v-else class="cursor-pointer text-14px">
          <span
            class="font-bt2"
            @click="router.push({ path: '/login', query: { md: 'register' } })"
          >
            注册
          </span>
          <span class="px-2px">/</span>
          <span class="font-bt2" @click="router.push('/login')">{{ t('header.login') }}</span>
        </div>

        <!-- 移动端汉堡 -->
        <i class="pi pi-bars cursor-pointer text-20px md:hidden" @click="showMobile" />
      </div>
    </div>

    <!-- 移动端抽屉 -->
    <Drawer :visible="mobileOpen" position="right" class="w-280px!" @update:visible="setMobileOpen">
      <template #header>
        <span class="text-16px font-600">菜单</span>
      </template>

      <div class="relative mb-20px">
        <HeaderSearch
          v-model="input"
          :placeholder="t('header.searchPlaceholder')"
          @search="searchHandle"
        />
      </div>

      <ul class="fx-fd-col gap-4px text-14px">
        <li
          class="cursor-pointer rounded-4px px-10px py-12px hover:bg-surface"
          @click="go('/main')"
        >
          首页
        </li>
        <li
          class="cursor-pointer rounded-4px px-10px py-12px hover:bg-surface"
          @click="go('/classList')"
        >
          全部课程
        </li>
        <li
          class="cursor-pointer rounded-4px px-10px py-12px hover:bg-surface"
          @click="go('/classSearch')"
        >
          课程搜索
        </li>
        <li
          v-if="isLoggedIn"
          class="cursor-pointer rounded-4px px-10px py-12px hover:bg-surface"
          @click="go('/pay/carts')"
        >
          {{ t('header.cart') }}
        </li>
        <li
          v-if="isLoggedIn"
          class="cursor-pointer rounded-4px px-10px py-12px hover:bg-surface"
          @click="go('/personal/myClass')"
        >
          {{ t('header.learningCenter') }}
        </li>
        <li
          v-if="!isLoggedIn"
          class="cursor-pointer rounded-4px px-10px py-12px hover:bg-surface"
          @click="go('/login')"
        >
          {{ t('header.loginOrRegister') }}
        </li>
        <li
          v-else
          class="cursor-pointer rounded-4px px-10px py-12px text-danger hover:bg-surface"
          @click="logoutHandle"
        >
          {{ t('header.logout') }}
        </li>

        <!-- 移动端语言切换：桌面那个是 hidden md:flex，窄屏下不给入口就没法切语言 -->
        <li class="flex items-center justify-between px-10px py-12px text-ink-3">
          <span>{{ t('language.label') }}</span>
          <LanguageSwitch />
        </li>
      </ul>
    </Drawer>
  </header>
</template>

<style scoped>
/**
 * 头部容器。
 *
 * 高度靠 `padding-top` 撑出来，而不是给 `height`：导航行本身是 60px 且在正常流里，
 * 补一段上边距就等于"头顶多出一层"。
 *
 * <h3>⚠️ 收起时正文会跟着上移 56px —— 这是**已知且刻意接受**的代价</h3>
 * <p>（早先这里写着"导航行始终贴底、位置不动，收起过程中不会跳"，**那是错的**：
 * 头部是 `sticky top-0` 且在正常流里，`padding-top` 被收掉时头部整体变矮，
 * 导航行与**下方所有正文**都会随之上移。实测：滚 30px 时导航行与正文各多位移 56px。）</p>
 *
 * <p>为什么会这样：头部要"变高"，就必然占掉正文的空间；而 `sticky` 的头部如果
 * 永久多占 56px，长列表页的可视区会被明显压缩。要在滚动后把这 56px 还回去，
 * **只能**让头部变矮 —— 而它在文档流里，一变矮正文就跟着动。这是物理约束，
 * 不是实现取巧：想两者兼得，就得让装饰层脱离文档流（overlay），
 * 那样它会盖在正文上方或被正文遮住，观感更差。</p>
 *
 * <p>所以这里的取舍是：<b>接受收起时的一次位移，换取长页面滚动时的可视区</b>。
 * 0.32s 的过渡让它看起来是"收起来"而不是"闪一下"。阈值取 64px（而不是更小的值），
 * 是为了避开"刚滚一点点就触发"的观感 —— 那种情况下 56px 的额外位移最容易被察觉。</p>
 */
.site-header {
  position: relative;
  padding-top: 56px;
  transition: padding-top 0.32s ease;
}

.site-header.is-compact {
  padding-top: 0;
}

/* 移动端屏幕金贵：只留一点点，别为了好看挤掉正文 */
@media (max-width: 768px) {
  .site-header {
    padding-top: 22px;
  }
}

/**
 * 装饰层。
 *
 * `overflow: hidden` 加在**这一层**（不是 header）：光斑故意画到边界之外，
 * 不裁会溢出到页面其它地方；但裁在 header 上会把分类/学习中心的浮层一起切掉。
 * `pointer-events: none` 保证它绝不拦截点击与 hover（分类下拉靠 hover 展开）。
 */
.header-decor {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
  opacity: 1;
  transition: opacity 0.32s ease;
}

.site-header.is-compact .header-decor {
  opacity: 0;
}

.decor {
  position: absolute;
  display: block;
  will-change: transform;
}

/* ---------- 柔和光斑：给白色顶栏一点品牌色温度 ---------- */

.decor--blob1 {
  top: -54px;
  left: 3%;
  width: 340px;
  height: 150px;
  border-radius: 50%;
  background: radial-gradient(closest-side, rgb(32 128 247 / 42%), transparent 100%);
}

.decor--blob2 {
  top: -64px;
  right: 8%;
  width: 400px;
  height: 170px;
  border-radius: 50%;
  background: radial-gradient(closest-side, rgb(255 115 79 / 24%), transparent 100%);
}

/* ---------- 点阵：只在左侧渐显，避免整条顶栏都是网点 ---------- */

.decor--grid {
  inset: 0;
  background-image: radial-gradient(rgb(25 35 43 / 12%) 1px, transparent 1px);
  background-size: 22px 22px;
  -webkit-mask-image: linear-gradient(to right, #000 0%, transparent 46%);
  mask-image: linear-gradient(to right, #000 0%, transparent 46%);
}

/* ---------- 几何点缀：景深最大，鼠标一动就能看出来 ---------- */

.decor--ring {
  top: 16px;
  right: 21%;
  width: 44px;
  height: 44px;
  border: 2px solid rgb(32 128 247 / 42%);
  border-radius: 50%;
}

.decor--square {
  top: 22px;
  right: 5%;
  width: 26px;
  height: 26px;
  border-radius: 7px;
  background: rgb(32 128 247 / 24%);
}

.decor--dot1 {
  top: 24px;
  left: 47%;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: rgb(32 128 247 / 65%);
}

.decor--dot2 {
  top: 62px;
  left: 29%;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: rgb(255 115 79 / 72%);
}

.decor--dot3 {
  top: 12px;
  left: 62%;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: rgb(25 35 43 / 32%);
}

/**
 * 减弱动效：整个视差在 JS 里已经跳过（`scope.reduced`），
 * 这里只把 `will-change` 关掉，避免白白占一层合成层。
 */
@media (prefers-reduced-motion: reduce) {
  .decor {
    will-change: auto;
  }

  .site-header {
    transition: none;
  }
}
</style>
