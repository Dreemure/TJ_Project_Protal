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
/** 归一化目标位移（-1~1，鼠标**横坐标**映射而来） */
let tx = 0
/** 缓动后的当前值（逼近 tx，产生拖尾） */
let cx = 0

/**
 * 深度 1 的元素在满偏时的水平位移（px）。
 *
 * ⚠️ **只做 X 轴**，刻意不留 Y 轴系数。装饰带本身只有 56px 高，
 * 纵向位移会立刻把元素顶出可视区，观感上也只会变成"整条带子上下抖"、
 * 读不出层次。横向错位才是差分的来源。要加回 Y 轴请先想清楚这一点。
 *
 * 46 这个值：带子高度 56px、元素宽度多在 20~120px，满偏时最深层走 ~106px、
 * 最浅层走 ~5px，两者差 20 倍 —— 层次拉得开，又不会让元素飞出屏幕。
 */
const AMP_X = 46
/** 每帧逼近比例。0.12 在 60fps 下约 0.2s 追平 —— 再大就"贴脸"、再小就"发飘" */
const FOLLOW = 0.12
/** 收敛阈值：低于它就不再排帧 */
const EPSILON = 0.002

const tick = (): void => {
  rafId = 0
  if (!scope) return
  cx += (tx - cx) * FOLLOW
  for (const el of decorEls) {
    const depth = Number(el.dataset.depth ?? '1')
    // 只写 x —— y 一律不动（理由见 AMP_X）
    scope.gsap.set(el, { x: -cx * AMP_X * depth })
  }
  if (Math.abs(tx - cx) > EPSILON) {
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
  if (rect.width === 0) return
  // 只取**横坐标**，映射到 -1~1：左半边为负、右半边为正、中心为 0
  tx = ((event.clientX - rect.left) / rect.width) * 2 - 1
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
      ⚠️ 顺序很关键：**导航行在最上面，装饰带在它下面**。
      早先是反过来的（用 padding-top 把导航压到底部），后果是收起时
      **导航行自己会往上跳 56px** —— 顶栏自己动，观感很差。
      现在导航行永远贴顶不动，收起时收掉的是它**下面**那条带子。
    -->
    <div class="container relative z-2 flex h-60px items-center gap-20px">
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

    <!--
      差分装饰带 —— **在导航行下面**。

      `data-depth` = 视差深度（越大动得越多）。**只做 X 轴位移**：
      这条带子只有 56px 高，纵向位移会立刻把元素顶出可视区，
      观感上也只会变成"整条带子上下抖"，读不出层次 —— 横向错位才是差分的来源。
    -->
    <div class="header-decor" aria-hidden="true">
      <!-- 背景层：渐变图 + 品牌色罩 + 点阵。深度最小，动得最少，起到"底"的作用 -->
      <div class="decor-wash" data-depth="0.1" />
      <div class="decor-grid" data-depth="0.2" />

      <!-- 光晕：给整条带子做出色彩起伏，避免"一条死平的色带" -->
      <span class="decor decor--glow-a" data-depth="0.55" />
      <span class="decor decor--glow-b" data-depth="0.8" />

      <!-- 代码符号贴纸：这门课教编程，用 </> { } # 比纯几何块更贴题 -->
      <span class="decor decor--glyph decor--glyph-1" data-depth="1.3">&lt;/&gt;</span>
      <span class="decor decor--glyph decor--glyph-2" data-depth="1.75">{ }</span>
      <span class="decor decor--glyph decor--glyph-3" data-depth="1.05">#</span>

      <!-- 几何点缀：景深最大，鼠标一动就能明显看出来 -->
      <span class="decor decor--ring" data-depth="1.5" />
      <span class="decor decor--card" data-depth="2.05" data-rotate="-9" />
      <span class="decor decor--pill" data-depth="1.6" />
      <span class="decor decor--dot decor--dot-1" data-depth="2.3" />
      <span class="decor decor--dot decor--dot-2" data-depth="1.45" />
      <span class="decor decor--dot decor--dot-3" data-depth="1.9" />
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
 * <h3>结构：导航行在最上面，差分装饰带在它下面</h3>
 * <pre>
 *   ┌──────────────────────────────────────────┐
 *   │  导航行 60px（logo / 分类 / 搜索 / 用户） │  ← sticky 贴顶，**永远不动**
 *   ├──────────────────────────────────────────┤
 *   │  差分装饰带 56px（可收起）                │  ← 滚过阈值后高度收到 0
 *   └──────────────────────────────────────────┘
 * </pre>
 *
 * <p>⚠️ 这个顺序是修出来的。早先装饰层在导航行**上面**（用 `padding-top` 把导航压到底部），
 * 后果是收起时**导航行自己会往上跳 56px** —— 顶栏自己动，观感很差。
 * 现在导航行贴顶不动，收起时收掉的是它下面那条带子的高度。</p>
 *
 * <p>收起时正文仍然会上移 56px，这是**物理约束**：带子在文档流里，
 * 要把它占的空间还回去就只能让它变矮。要连正文都不动，就得让带子脱离文档流
 * （overlay），那样它要么盖住正文、要么被正文遮住，观感更差。
 * 换来的是长列表页滚动时可视区不被永久压缩。</p>
 *
 * <h3>⚠️ 这里**绝不能**写 `position`</h3>
 * <p>早先这里写过 `position: relative`，看着无害，实际把模板上的 `sticky` **整个覆盖掉了**：
 * scoped 样式编译出来是 `.site-header[data-v-xxx]`，比 UnoCSS 的 `.sticky` 多一个属性选择器、
 * 优先级更高 —— 于是头部变成 `relative`，**跟着页面一起滚走，根本不吸顶**。</p>
 *
 * <p>这个 bug 很阴：不报错、不告警，相对位置的断言也全都正常
 * （导航行在 header 内偏移恒为 0、装饰带 56→0 都对），
 * 只有去读 `getComputedStyle(header).position` 才会发现它是 `relative` 而不是 `sticky`。</p>
 *
 * <p>而且并不需要它：装饰带自己是 `relative`（子元素的定位基准），
 * 导航行那层也自带 `relative`，浮层都相对各自的父级定位 —— 没有一处依赖 header 当定位上下文。</p>
 */
.site-header {
  /* 刻意不写 position：交给模板上的 `sticky top-0`（原因见上） */
  background-color: #fff;
}

/**
 * 差分装饰带。
 *
 * - `position: relative`（不是 absolute）：它要**占据高度**，导航行才会被顶在上面；
 * - `overflow: hidden` 加在**这一层**而不是 header —— header 上有「分类」「学习中心」
 *   两个 absolute 浮层会超出边界（`top-50px`），裁在 header 上会把它们切掉；
 * - `pointer-events: none`：绝不拦截点击与 hover（分类下拉靠 hover 展开）；
 * - 收起用 `height: 0`：它是流内元素，高度归零就等于"把这条带子交还给正文"。
 */
.header-decor {
  position: relative;
  z-index: 1;
  height: 56px;
  overflow: hidden;
  pointer-events: none;
  transition: height 0.32s ease;
}

.site-header.is-compact .header-decor {
  height: 0;
}

/* 移动端：带子矮一截，别为装饰挤占本就不多的首屏 */
@media (max-width: 768px) {
  .header-decor {
    height: 40px;
  }
}

/**
 * 所有装饰层统一：绝对定位铺满这条带子，位移**只由 GSAP 写 `transform`**。
 *
 * ⚠️ 这些元素上**不要**再用 CSS 写 `transform`（例如居中常用的 `translateY(-50%)`）——
 * GSAP 的 `set(el, { x })` 会整体接管 `transform`，CSS 里那部分会被覆盖掉。
 * 需要"垂直居中"就用固定的 `top` 值（本条带子高度是常量，算得出来），
 * 或者交给 GSAP 用 `yPercent` 设一次。
 */
.decor,
.decor-wash,
.decor-grid {
  position: absolute;
  top: 0;
  bottom: 0;
  display: block;
  will-change: transform;
}

/**
 * 背景层：浅色品牌渐变 + 极淡的图片纹理。
 *
 * <h3>为什么是"浅色"而不是"彩色图片打底"</h3>
 * 第一版直接拿了一张高饱和的抽象渐变图当底（青→紫→品红），实测**很失败**：
 * ① 和站点色系打架（品牌是蓝 #2080f7 + 橙 #ff734f，logo 也是这两个色）；
 * ② 导航条与正文都是白底浅色，中间夹一条艳色带像是"贴上去的"；
 * ③ 底色一艳，白 60~80% 的装饰元素就全糊在底上、看不出形状。
 *
 * 现在改成：**浅色品牌渐变做底，图片只当纹理**（18% 不透明度）。
 * 这样它读起来是"头部自带的一点色彩"，而不是一条独立的横幅；
 * 装饰元素也改用品牌蓝/橙，在浅底上终于是"看得见"的。
 *
 * 宽度 112% + 左边 -6%：这一层也有横向位移，不留余量一动就会露出边缘。
 */
.decor-wash {
  left: -6%;
  width: 112%;
  background-image:
    /* 第二层：品牌色罩。把纹理拽回站点色系（蓝 → 暖橙），两端重、中间几乎透明 */
    linear-gradient(
      90deg,
      rgb(32 128 247 / 30%) 0%,
      rgb(32 128 247 / 12%) 24%,
      rgb(255 255 255 / 0%) 46%,
      rgb(255 115 79 / 18%) 72%,
      rgb(255 115 79 / 40%) 100%
    ),
    /* 第一层：处理过的纹理图（原始的抽象渐变图去饱和 + 双色调后只剩柔和起伏） */
    url('@/assets/header-band.jpg');
  background-position: center, center;
  background-size: cover, cover;
}

/* 点阵纹理：品牌蓝的细点，两端淡出免得像"贴了张纸" */
.decor-grid {
  left: -6%;
  width: 112%;
  opacity: 0.42;
  background-image: radial-gradient(rgb(32 128 247 / 26%) 1px, transparent 1px);
  background-size: 16px 16px;
  -webkit-mask-image: linear-gradient(to right, transparent, #000 12%, #000 88%, transparent);
  mask-image: linear-gradient(to right, transparent, #000 12%, #000 88%, transparent);
}

/* 光晕：白的两团，做出"光从上面打下来"的柔和起伏 */
.decor--glow-a {
  top: -46px;
  left: 6%;
  width: 320px;
  height: 130px;
  border-radius: 50%;
  background: radial-gradient(closest-side, rgb(255 255 255 / 85%), transparent 100%);
}

.decor--glow-b {
  top: -54px;
  right: 10%;
  width: 380px;
  height: 140px;
  border-radius: 50%;
  background: radial-gradient(closest-side, rgb(255 255 255 / 70%), transparent 100%);
}

/**
 * 代码符号贴纸。
 *
 * 用 `</>` `{ }` `#` 而不是纯几何块：这门课教编程，符号一眼就"贴题"，
 * 而且纯文字零资源成本、任何缩放下都清晰。
 * 位置用固定 `top`（不用 transform 居中，见上面的说明）。
 */
.decor--glyph {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-weight: 700;
  line-height: 1;
  color: rgb(32 128 247 / 52%);
  user-select: none;
}

.decor--glyph-1 {
  top: 17px;
  left: 17%;
  font-size: 19px;
}

.decor--glyph-2 {
  top: 24px;
  left: 61%;
  font-size: 15px;
  color: rgb(255 115 79 / 72%);
}

.decor--glyph-3 {
  top: 9px;
  left: 39%;
  font-size: 14px;
  color: rgb(32 128 247 / 34%);
}

/* 几何点缀：景深最大，鼠标一动就能明显看出来 */
.decor--ring {
  top: 11px;
  right: 21%;
  width: 34px;
  height: 34px;
  border: 2px solid rgb(32 128 247 / 40%);
  border-radius: 50%;
}

.decor--card {
  top: 15px;
  right: 5%;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: rgb(255 115 79 / 30%);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 60%);
}

.decor--pill {
  top: 33px;
  left: 29%;
  width: 46px;
  height: 11px;
  border-radius: 9999px;
  background: rgb(32 128 247 / 26%);
}

.decor--dot {
  border-radius: 50%;
  background: rgb(32 128 247 / 62%);
}

.decor--dot-1 {
  top: 10px;
  left: 52%;
  width: 7px;
  height: 7px;
}

.decor--dot-2 {
  top: 35px;
  left: 11%;
  width: 5px;
  height: 5px;
  background: rgb(255 115 79 / 60%);
}

.decor--dot-3 {
  top: 27px;
  left: 75%;
  width: 6px;
  height: 6px;
  background: rgb(255 115 79 / 55%);
}

/**
 * 内阴影：上沿提亮、下沿压暗，把"一条平色带"变成有厚度的一条。
 * 放在 `::after` 上（不参与视差，是个固定罩层）。
 */
.header-decor::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(
    180deg,
    rgb(255 255 255 / 55%) 0%,
    rgb(255 255 255 / 0%) 42%,
    rgb(32 128 247 / 7%) 100%
  );
}

@media (prefers-reduced-motion: reduce) {
  .decor {
    will-change: auto;
  }

  .site-header {
    transition: none;
  }
}
</style>
