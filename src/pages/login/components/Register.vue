<script setup lang="ts">
/**
 * 注册（迁移自 tj-protal/src/pages/login/components/Register.vue）
 *
 * 与老项目的差异：
 *   1. `el-form` / `el-input` / `el-checkbox` → `InputText`，校验改为本地 `errors`；
 *   2. `ElMessage` → `getToast()`；
 *   3. 发送验证码走 `verifycode({ phone })`（后端是 `POST /user/v2/users/verify-code?phone=`）；
 *   4. 注册走 `userRegist`，后端 `StudentFormDTO` 只有 `cellPhone` / `password` / `code` 三个字段：
 *      没有「用户名」，登录名由后端按手机号生成，所以不能再传 `username`；
 *   5. 老项目注册成功后只提示不跳转（`setTimeout` 里 emit 'pass'），这里保留该行为；
 *   6. 验证码倒计时用 `useInterval` + `useCounter`，切换登录态的延时用 `useTimeout`，
 *      发验证码 / 注册都是动作类请求，直接调用接口 + 各自的提交标志防重入。
 */
import { computed, reactive, ref } from 'vue'

import { useBoolean, useCounter, useInterval, useTimeout } from 'vue-hooks-plus'

import InputText from 'primevue/inputtext'

import { userRegist, verifycode } from '@/api/user'
import { useI18n } from '@/locales'
import { getToast } from '@/utils/primevue-feedback'

const emit = defineEmits<{
  (e: 'goHandle', act: 'pass'): void
}>()

// 类型安全的 useI18n（key 写错在编译期就会报错），统一从 @/locales 导入
const { t } = useI18n()

/** 手机号正则：与老项目一致 */
const PHONE_REG = /^(13[0-9]|14[01456879]|15[0-35-9]|16[2567]|17[0-8]|18[0-9]|19[0-35-9])\d{8}$/
/** 验证码倒计时秒数 */
const COUNTDOWN_SECONDS = 60
/** 倒计时刷新间隔（毫秒） */
const COUNTDOWN_INTERVAL = 1000
/** 注册成功后切回登录态的延时（毫秒）：与老项目的 setTimeout 500 一致 */
const SWITCH_DELAY = 500

/** 注册表单 */
const fromData = reactive({
  cellPhone: '',
  password: '',
  code: '',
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

/** 切回登录态的延时：delay 为 undefined 时不起定时器，只有注册成功才会赋值 */
const switchDelay = ref<number | undefined>(undefined)

useTimeout(() => {
  emit('goHandle', 'pass')
}, switchDelay)

/** 字段级错误文案 */
const errors = computed<{ cellPhone: string; password: string; code: string }>(() => ({
  cellPhone: PHONE_REG.test(fromData.cellPhone.trim()) ? '' : t('login.phoneInvalid'),
  password: fromData.password ? '' : t('login.passwordPlaceholder'),
  code: fromData.code.trim() ? '' : t('login.smsCodeRequired'),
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

/** 提交中：模板用它做按钮禁用 / 「注册中…」文案，同时充当防重入标志 */
const loading = ref(false)

/**
 * 提交注册。
 * 注册是动作类请求，直接调用接口 + 提交标志防重入；
 * 非 200 由页面按重构前的分支提示（拦截器已 toast 一次）。
 */
const submitForm = async (): Promise<void> => {
  markSubmitted()
  if (errors.value.cellPhone || errors.value.password || errors.value.code) return
  if (loading.value) return

  loading.value = true
  try {
    // 后端 `StudentFormDTO` 只有手机号 + 密码 + 验证码（用户名由后端按手机号生成）
    const res = await userRegist({
      cellPhone: fromData.cellPhone.trim(),
      password: fromData.password,
      code: fromData.code.trim(),
    })

    if (res?.code !== 200) {
      getToast()?.add({
        severity: 'error',
        summary: t('login.registerFailed'),
        detail: res?.msg ?? t('login.registerError'),
        life: 3000,
      })
      return
    }

    getToast()?.add({
      severity: 'success',
      summary: t('common.success'),
      detail: t('login.registerSuccess'),
      life: 3000,
    })
    // 与老项目一致：提示后短暂停顿再切回登录态
    switchDelay.value = SWITCH_DELAY
  } catch {
    // 拦截器已统一 toast
  } finally {
    loading.value = false
  }
}

/** 去登录 */
const goLogin = (): void => {
  emit('goHandle', 'pass')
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
      <InputText
        v-model="fromData.password"
        type="password"
        :placeholder="t('login.passwordPlaceholder')"
        class="h-40px w-full text-14px"
      />
      <small v-if="submitted && errors.password" class="text-12px text-danger">
        {{ errors.password }}
      </small>
    </div>

    <div class="mb-16px">
      <div class="flex items-center gap-10px">
        <InputText
          v-model="fromData.code"
          :placeholder="t('login.smsCodePlaceholder')"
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
      <small v-if="submitted && errors.code" class="text-12px text-danger">
        {{ errors.code }}
      </small>
    </div>

    <div class="bt mb-15px" :class="{ 'bt-dis': loading }" @click="submitForm">
      {{ loading ? t('login.registering') : t('login.registerButton') }}
    </div>

    <div class="text-center font-bt" @click="goLogin">{{ t('login.goLogin') }}</div>
  </div>
</template>
