<script setup lang="ts">
/**
 * 登录 - 手机验证码登录（迁移自 tj-protal/src/pages/login/components/LoginPhone.vue）
 *
 * 老项目这个组件其实是「坏」的：
 *   1. 一进提交就弹「暂不支持手机号登录」，然后继续往下走；
 *   2. `userLogins` / `store` / `router` / `getUserInfo` 全都没 import，
 *      真点到就是 ReferenceError；
 *   3. `rules` 里的 `userName` 字段名与表单的 `cellPhone` 对不上，校验形同虚设；
 *   4. `getUserInfo` 返回值没做 `.code` 校验就直接 `store.setUserInfo`。
 * 这里按「手机验证码登录」的真实语义补齐：`phoneLogins`（`@/api/user`，内部注入 type=2），
 * 手机号与验证码都做校验，登录成功写 store 后跳 `/main`（或 `?redirect=`）。
 *
 * 另外：老项目模板里没有「发送验证码」按钮，短信登录无法走通，这里补上并加了 60s 倒计时，
 * 避免用户连续点击刷短信。
 *
 * 重构说明：短信倒计时用 `useInterval` + `useCounter`（delay 置空即停表，卸载时 hook 自动清理），
 * 发送验证码 / 登录都是动作类请求，直接调用接口 + 各自的提交标志防重入。
 */
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { useBoolean, useCounter, useInterval } from 'vue-hooks-plus'

import Checkbox from 'primevue/checkbox'
import InputText from 'primevue/inputtext'

import { getUserInfo, phoneLogins, verifycode } from '@/api/user'
import { useI18n } from '@/locales'
import { useUserStore } from '@/stores/user'
import { getToast } from '@/utils/primevue-feedback'

const emit = defineEmits<{
  (e: 'goHandle', act: 'register'): void
}>()

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()

// 类型安全的 useI18n（key 写错在编译期就会报错），统一从 @/locales 导入
const { t } = useI18n()

/** 手机号正则：与老项目 Register.vue 中使用的规则保持一致 */
const PHONE_REG = /^(13[0-9]|14[01456879]|15[0-35-9]|16[2567]|17[0-8]|18[0-9]|19[0-35-9])\d{8}$/
/** 验证码倒计时秒数 */
const COUNTDOWN_SECONDS = 60
/** 倒计时刷新间隔（毫秒） */
const COUNTDOWN_INTERVAL = 1000

/** 登录表单：沿用老项目的默认手机号，方便本地联调 */
const fromData = reactive({
  cellPhone: '13500010003',
  /** 验证码：接口的 `password` 字段在验证码登录时就是短信验证码 */
  password: '',
  /** 7天免登录：后端按它决定 refresh token 的 Cookie 是 7 天还是会话级 */
  rememberMe: true,
})

/** 是否已提交过，用于控制错误提示的显示时机 */
const [submitted, { setTrue: markSubmitted }] = useBoolean(false)
/**
 * 验证码倒计时剩余秒数，> 0 时按钮禁用。
 * `useCounter` 的 min 兜住 0，等价老项目的「减到 0 即停」。
 */
const [countdown, { set: setCountdown, dec: decCountdown }] = useCounter(0, {
  min: 0,
  max: COUNTDOWN_SECONDS,
})

/**
 * 倒计时定时器间隔。
 * `useInterval` 的 delay 为 `undefined` 时不起定时器，所以减到 0 就置空（等价老项目的 stopTimer）；
 * 组件卸载时 hook 自己清理，不必再手写 onBeforeUnmount。
 */
const countdownDelay = ref<number | undefined>(undefined)

useInterval(() => {
  decCountdown()
  if (countdown.value <= 0) countdownDelay.value = undefined
}, countdownDelay)

/** 字段级错误文案 */
const errors = computed<{ cellPhone: string; password: string }>(() => ({
  cellPhone: PHONE_REG.test(fromData.cellPhone.trim()) ? '' : t('login.phoneInvalid'),
  password: fromData.password.trim() ? '' : t('login.codeInvalid'),
}))

/** 发送中：模板用它禁用按钮，同时防连点重复发短信 */
const sending = ref(false)

/**
 * 发送验证码。
 * 动作类请求（发完只弹提示 + 起倒计时），直接调用接口即可。
 * 与重构前一致：只有 code === 200 才提示成功并开始倒计时，失败什么都不做
 * （拦截器已统一 toast）。倒计时中 / 请求中都直接忽略（与重构前的判断一致）。
 */
const verifycodeHandle = async (): Promise<void> => {
  if (countdown.value > 0 || sending.value) return
  if (!PHONE_REG.test(fromData.cellPhone.trim())) {
    getToast()?.add({
      severity: 'error',
      summary: t('common.tip'),
      detail: t('login.phoneInvalid'),
      life: 3000,
    })
    return
  }

  sending.value = true
  try {
    const res = await verifycode({ phone: fromData.cellPhone.trim() })
    if (res?.code !== 200) return

    getToast()?.add({
      severity: 'success',
      summary: t('common.success'),
      detail: t('login.codeSent'),
      life: 3000,
    })
    setCountdown(COUNTDOWN_SECONDS)
    countdownDelay.value = COUNTDOWN_INTERVAL
  } catch {
    // 拦截器已统一 toast
  } finally {
    sending.value = false
  }
}

/** 去注册 */
const goRegister = (): void => {
  emit('goHandle', 'register')
}

/** 提交中：模板用它做按钮禁用 / 「登录中…」文案，同时充当防重入标志 */
const loading = ref(false)

/**
 * 提交登录。
 * 登录是动作类请求，直接调用接口 + 提交标志防重入；
 * 同 LoginPass：非 200 由页面提示，保证失败分支与重构前一致。
 */
const submitForm = async (): Promise<void> => {
  markSubmitted()
  if (errors.value.cellPhone || errors.value.password) return
  if (loading.value) return

  loading.value = true
  try {
    const res = await phoneLogins({
      cellPhone: fromData.cellPhone.trim(),
      // 验证码登录时后端直接把 password 当验证码取（`loginByVerifyCode(cellPhone, password)`）
      password: fromData.password.trim(),
      rememberMe: fromData.rememberMe,
    })

    if (res?.code !== 200) {
      getToast()?.add({
        severity: 'error',
        summary: t('login.loginFailed'),
        detail: res?.msg ?? t('login.wrongPhoneOrCode'),
        life: 3000,
      })
      return
    }

    // 登录接口的 data 就是 access token 字符串（不是 { token } 对象）
    const token = res.data
    if (!token) {
      getToast()?.add({
        severity: 'error',
        summary: t('login.loginFailed'),
        detail: t('login.tokenError'),
        life: 3000,
      })
      return
    }

    userStore.setToken(token)

    try {
      const info = await getUserInfo()
      if (info?.code === 200 && info.data) {
        userStore.setUserInfo(info.data)
      }
    } catch {
      // 拦截器已统一提示
    }

    const redirect = route.query.redirect
    const target = Array.isArray(redirect) ? redirect[0] : redirect
    router.push(typeof target === 'string' && target ? target : '/main')
  } catch {
    // 拦截器已统一 toast
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="mt-30px md:mt-40px">
    <div class="mb-16px">
      <InputText
        v-model="fromData.cellPhone"
        :placeholder="t('login.phonePlaceholder')"
        class="h-40px w-full text-14px"
      />
      <small v-if="submitted && errors.cellPhone" class="text-12px text-danger">
        {{ errors.cellPhone }}
      </small>
    </div>

    <div class="mb-16px">
      <div class="flex items-center gap-10px">
        <InputText
          v-model="fromData.password"
          :placeholder="t('login.codePlaceholder')"
          class="h-40px min-w-0 flex-1 text-14px"
        />
        <span
          class="bt bt-grey w-96px shrink-0 text-14px leading-35px"
          :class="{ 'bt-dis': countdown > 0 || sending }"
          @click="verifycodeHandle"
        >
          {{ countdown > 0 ? `${countdown}s` : t('login.sendCode') }}
        </span>
      </div>
      <small v-if="submitted && errors.password" class="text-12px text-danger">
        {{ errors.password }}
      </small>
    </div>

    <div class="fx-sb fx-al-ct mb-15px text-14px">
      <div class="flex items-center gap-8px">
        <Checkbox v-model="fromData.rememberMe" binary input-id="phone-remember" />
        <label for="phone-remember" class="cursor-pointer text-ink-3">
          {{ t('login.rememberMe') }}
        </label>
      </div>
      <div class="text-ink-3">{{ t('login.forgotPassword') }}</div>
    </div>

    <div class="bt mb-15px" :class="{ 'bt-dis': loading }" @click="submitForm">
      {{ loading ? t('login.loggingIn') : t('login.loginButton') }}
    </div>

    <div class="text-center font-bt" @click="goRegister">{{ t('login.goRegister') }}</div>
  </div>
</template>
