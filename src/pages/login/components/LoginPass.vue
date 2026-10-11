<script setup lang="ts">
/**
 * 登录 - 账号密码登录（迁移自 tj-protal/src/pages/login/components/LoginPass.vue）
 *
 * 与老项目的差异：
 *   1. `el-form` + `el-input` + `el-checkbox` → `InputText` + `Checkbox`，
 *      校验从 el-form 的 rules 改为本地 `errors` 计算 + 提交前统一校验（本项目没有表单组件）；
 *   2. `ElMessage` → `getToast()`；`/main/index` → `/main`，并支持 `?redirect=` 回跳；
 *   3. 修复老项目 bug：`store.setToken(res.data)` 传的是整个响应对象，而登录接口的
 *      `data` 就是 access token 字符串，这里直接取 `res.data`；
 *   4. 修复老项目 bug：接口返回非 200 时只 `console.log('登录失败')` 不提示用户，
 *      这里补上失败提示；
 *   5. `type: 1` 由 `@/api/user` 的 `userLogins` 内部注入，页面不再重复传；
 *   6. 登录是动作类请求（拿到结果只写 store / 跳转，不参与渲染），直接调用接口 +
 *      一个提交标志防重入，不再套 `useRequest` / `useLockFn`。
 */
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { useBoolean } from 'vue-hooks-plus'

import Checkbox from 'primevue/checkbox'
import InputText from 'primevue/inputtext'

import { getUserInfo, userLogins } from '@/api/user'
import { useUserStore } from '@/stores/user'
import { getToast } from '@/utils/primevue-feedback'

const emit = defineEmits<{
  (e: 'goHandle', act: 'register'): void
}>()

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()

/** 登录表单：沿用老项目的默认账号，方便本地联调 */
const fromData = reactive({
  username: '18810966208',
  password: '123456',
  /** 7天免登录：后端按它决定 refresh token 的 Cookie 是 7 天还是会话级 */
  rememberMe: true,
})

/** 是否已提交过，用于控制错误提示的显示时机（避免刚进页面就一片红） */
const [submitted, { setTrue: markSubmitted }] = useBoolean(false)

/** 字段级错误文案 */
const errors = computed<{ username: string; password: string }>(() => ({
  username: fromData.username.trim() ? '' : '请输入正确的用户名或手机号',
  password: fromData.password ? '' : '请输入正确的密码',
}))

/** 去注册 */
const goRegister = (): void => {
  emit('goHandle', 'register')
}

/** 登录成功后写入 store 并跳转（支持 ?redirect= 回跳） */
const redirectAfterLogin = (): void => {
  const redirect = route.query.redirect
  const target = Array.isArray(redirect) ? redirect[0] : redirect
  router.push(typeof target === 'string' && target ? target : '/main')
}

/** 提交中：模板用它做按钮禁用 / 「登录中…」文案，同时充当防重入标志 */
const loading = ref(false)

/**
 * 提交登录。
 *
 * 非 200 由页面提示：响应拦截器对业务失败（code !== 200）只 toast 不 reject，
 * 判不到就分不清「业务失败」「返回数据异常」「网络异常」三种情况。
 * 校验提示放在提交动作之前，不会被提交标志挡住。
 */
const submitForm = async (): Promise<void> => {
  markSubmitted()
  if (errors.value.username || errors.value.password) {
    getToast()?.add({
      severity: 'error',
      summary: '提示',
      detail: '登录出错，请重新尝试',
      life: 3000,
    })
    return
  }
  if (loading.value) return

  loading.value = true
  try {
    const res = await userLogins({
      username: fromData.username.trim(),
      password: fromData.password,
      rememberMe: fromData.rememberMe,
    })

    if (res?.code !== 200) {
      getToast()?.add({
        severity: 'error',
        summary: '登录失败',
        detail: res?.msg ?? '用户名或密码错误',
        life: 3000,
      })
      return
    }

    // 登录接口的 data 就是 access token 字符串（不是 { token } 对象）
    const token = res.data
    if (!token) {
      getToast()?.add({
        severity: 'error',
        summary: '登录失败',
        detail: '登录返回数据异常，请稍后重试',
        life: 3000,
      })
      return
    }

    // token 必须先落到 store（并持久化到 sessionStorage），后续 getUserInfo 才会带上 authorization 头
    userStore.setToken(token)

    // 获取用户信息；失败不阻塞登录（头部会按 token 再补拉一次）
    try {
      const info = await getUserInfo()
      if (info?.code === 200 && info.data) {
        userStore.setUserInfo(info.data)
      }
    } catch {
      // 拦截器已统一提示
    }

    redirectAfterLogin()
  } catch {
    // 拦截器已统一 toast，这里只需保证不崩
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="mt-30px md:mt-40px">
    <div class="mb-16px">
      <InputText
        v-model="fromData.username"
        placeholder="请输入用户名或手机号"
        class="h-40px w-full text-14px"
      />
      <small v-if="submitted && errors.username" class="text-12px text-danger">
        {{ errors.username }}
      </small>
    </div>

    <div class="mb-16px">
      <InputText
        v-model="fromData.password"
        type="password"
        placeholder="请输入密码"
        class="h-40px w-full text-14px"
      />
      <small v-if="submitted && errors.password" class="text-12px text-danger">
        {{ errors.password }}
      </small>
    </div>

    <div class="fx-sb fx-al-ct mb-15px text-14px">
      <div class="flex items-center gap-8px">
        <Checkbox v-model="fromData.rememberMe" binary input-id="login-remember" />
        <label for="login-remember" class="cursor-pointer text-ink-3">7天免登录</label>
      </div>
      <div class="text-ink-3">找回密码</div>
    </div>

    <div class="bt mb-15px" :class="{ 'bt-dis': loading }" @click="submitForm">
      {{ loading ? '登录中…' : '登 录' }}
    </div>

    <div class="text-center font-bt" @click="goRegister">去注册</div>
  </div>
</template>
