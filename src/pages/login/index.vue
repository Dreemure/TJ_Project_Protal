<script setup lang="ts">
/**
 * 登录页（迁移自 tj-protal/src/pages/login/index.vue）
 *
 * 结构：左侧全屏背景视频 + 居中登录卡片（账号登录 / 短信登录 / 注册三态切换）。
 * 老项目在这里还挂了 `<Footer>`；本项目全局布局（src/pages/layouts/index.vue）已经渲染
 * Header / Footer，页面内不再重复引入，避免出现两个页脚。
 *
 * 移动端（md 以下）：隐藏背景视频（省流量、避免 iOS 无法自动播放），卡片改为
 * 常规文档流、宽度占满并留安全边距。
 */
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import { usePageSeo } from '@/composables/usePageSeo'
import { useI18n } from '@/locales'
import LoginPass from './components/LoginPass.vue'
import LoginPhone from './components/LoginPhone.vue'
import Register from './components/Register.vue'

type LoginAct = 'pass' | 'phone' | 'register'

const route = useRoute()

// 类型安全的 useI18n（key 写错在编译期就会报错），统一从 @/locales 导入
const { t } = useI18n()

/** 当前登录方式 */
const act = ref<LoginAct>('pass')

/** 标题栏：注册态不展示「账号登录 / 短信登录」切换 */
const isRegister = computed<boolean>(() => act.value === 'register')

/** 切换登录方式 */
const changeLoginType = (type: LoginAct): void => {
  act.value = type
}

/** 子组件切换（去注册 / 去登录） */
const goHandle = (val: LoginAct): void => {
  act.value = val
}

// 头部的「注册」入口通过 URL 触发：/login?md=register
watch(
  () => route.query.md,
  (md) => {
    if (md === 'pass' || md === 'phone' || md === 'register') {
      act.value = md
    }
  },
  { immediate: true },
)

// 登录页属于受保护页面：不索引、不跟踪、不留快照
// 登录地址可能带 redirect 等参数，不声明 canonical
usePageSeo({
  title: '登录',
  description:
    '登录天机学堂，继续学习Java、前端、Python、大数据、人工智能等热门IT课程，黑马程序员名师指导，实战驱动，助力高薪就业。',
  canonicalPath: null,
  indexing: 'protected',
})
</script>

<template>
  <div class="relative min-h-[calc(100vh-var(--header-height))] w-full overflow-hidden bg-surface">
    <!--
      背景视频：纯装饰，移动端隐藏。

      ⚠️ 必须用 `absolute inset-0` 铺满，**不能只写 `h-full`**。
      父级是 `min-h-[calc(100vh-var(--header-height))]` —— 只有 `min-height`、没有 `height`，
      而 `height: 100%` 需要一个**确定高度**的父级才能解析；父级没有，它就退化成 `auto`，
      视频于是按自身宽高比撑高。实测：视频 1920×1080，在 1440 宽的容器里算出 **810px**，
      而容器是 **840px** ⇒ 底部**恰好露出 30px** 的页面底色 ——
      表现为一条浅灰横带，很像"布局没对齐"，但它其实是高度解析的坑。
      `absolute inset-0` 不受父级高度机制影响，父级怎么改都不会再有缝。
    -->
    <video
      autoplay
      loop
      muted
      playsinline
      preload="auto"
      class="absolute inset-0 hidden h-full w-full object-cover md:block"
    >
      <source src="@/assets/login.mp4" type="video/mp4" />
    </video>

    <!-- 登录卡片 -->
    <div
      class="flex items-center justify-center px-16px py-30px md:absolute md:inset-0 md:px-0 md:py-0"
    >
      <div
        class="w-full max-w-400px rounded-8px bg-white px-24px py-30px shadow-[0_2px_5px_3px_rgba(0,0,0,0.10)] md:px-45px md:py-40px"
      >
        <!-- 登录方式切换 -->
        <div v-if="!isRegister" class="flex justify-center text-center text-16px text-ink-3">
          <span
            class="fx-1 cursor-pointer pb-6px"
            :class="act === 'pass' ? 'relative font-600 text-ink' : ''"
            @click="changeLoginType('pass')"
          >
            {{ t('login.passLogin') }}
            <span
              v-if="act === 'pass'"
              class="absolute bottom-0 left-1/2 h-4px w-33px -translate-x-1/2 rounded-4px bg-main"
            />
          </span>
          <span
            class="fx-1 cursor-pointer pb-6px"
            :class="act === 'phone' ? 'relative font-600 text-ink' : ''"
            @click="changeLoginType('phone')"
          >
            {{ t('login.phoneLogin') }}
            <span
              v-if="act === 'phone'"
              class="absolute bottom-0 left-1/2 h-4px w-33px -translate-x-1/2 rounded-4px bg-main"
            />
          </span>
        </div>

        <!-- 注册标题 -->
        <div v-else class="text-center font-600 text-ink">{{ t('login.registerTitle') }}</div>

        <!-- 账号密码登录 -->
        <LoginPass v-if="act === 'pass'" @go-handle="goHandle" />
        <!-- 手机号验证码登录 -->
        <LoginPhone v-else-if="act === 'phone'" @go-handle="goHandle" />
        <!-- 注册 -->
        <Register v-else @go-handle="goHandle" />
      </div>
    </div>
  </div>
</template>
