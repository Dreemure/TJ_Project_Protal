<script setup lang="ts">
/**
 * 个人设置（迁移自 tj-protal/src/pages/personal/mySet.vue）。
 *
 * 结构：基本信息（昵称 / 性别 / 更新信息 / 头像上传）+ 安全设置（登录密码 / 绑定手机 / 绑定邮箱）。
 *
 * 迁移要点：
 *   1. `el-radio` + `el-radio-group` → PrimeVue `RadioButton` + `RadioButtonGroup`
 *      （Element 的 `:label` 在新版语义变了，这里用 `:value`）；
 *   2. `el-upload` 在 PrimeVue 里没有等价的「一步直传」组件，改用原生 file input + FormData
 *      直传老后端的 `${host}/ms/files`。注意 `@/utils/request.ts` 的拦截器会把 Content-Type
 *      固定成 `application/json`，不能用来传文件，所以这里单独用 axios；
 *   3. 用户信息统一从 `@/stores/user` 取，字段名对齐后端 `UserDetailVO`：
 *      昵称是 `name`、头像是 `icon`、手机号是 `cellPhone`（老项目猜的 `nickname`/`avatar`/`phone`
 *      后端不返回）；
 *   4. **更新信息必须同时改密**：`PUT /user/v2/users` 的后端实现是 `updateUserWithPassword`，
 *      `UserFormDTO` 的 `oldPassword` / `password` 都是 `@NotNull`，只传昵称会 400。
 *      所以基本信息里补上「原密码 / 新密码」两个输入（老项目个人设置里本来就有密码项），
 *      提交时与昵称、头像、性别一起发送；
 *   5. 安全设置里的手机号 / 邮箱老项目是写死的假数据（177****8888 / anthony@itcast.cn），
 *      这里改成读 store 的真实字段，为空显示「未绑定」。
 *
 * 请求处理：上传中状态用 `useBoolean`；「更新信息」是动作类请求，提交标志 + 直接调用接口
 * （保存成功后重新拉用户信息刷新页面）。
 */
import axios from 'axios'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import RadioButton from 'primevue/radiobutton'
import RadioButtonGroup from 'primevue/radiobuttongroup'
import { computed, reactive, ref } from 'vue'
import { useBoolean } from 'vue-hooks-plus'

import { getUserInfo, unbindEmail, updateEmail, updatePhone, updateUserInfo } from '@/api/user'
import avatarPlaceholder from '@/assets/icon_touxiang.png'
import { usePageSeo } from '@/composables/usePageSeo'
import TableSwitchBar from '@/components/TableSwitchBar.vue'
import { getApiHost } from '@/config/proxy'
import { useUserStore } from '@/stores/user'
import { getToast } from '@/utils/primevue-feedback'

import CardsTitle from './components/CardsTitle.vue'
import { PERSONAL_SEO } from './seo'

// SEO 文案集中在 ./seo.ts，页面只取自己那一份，避免 12 个页面重复维护同一套文案
const seo = PERSONAL_SEO.mySet

// 个人中心属于受保护页面：不索引、不跟踪、不留快照
usePageSeo({
  title: seo.title,
  description: seo.description,
  canonicalPath: seo.path,
  indexing: 'protected',
})

const store = useUserStore()

const tabData = [
  { id: 0, name: '基本信息' },
  { id: 1, name: '安全设置' },
]

const act = ref(0)
const checkHandle = (val: number): void => {
  act.value = val
}

/**
 * 表单：字段名对齐后端 `UserFormDTO`（name / icon / gender / oldPassword / password）。
 * 前三个为空时兜底成空串 / 0；两个密码项是后端 `@NotNull` 的必填字段，由用户输入。
 */
const user = reactive({
  name: store.userInfo.name ?? store.userInfo.username ?? '',
  icon: store.userInfo.icon ?? '',
  gender: Number(store.userInfo.gender ?? 0),
  /** 原密码（后端必填） */
  oldPassword: '',
  /** 新密码（后端必填） */
  password: '',
})

/** 头像预览：优先本地新选的文件地址，其次是 store 里的头像 */
const imageUrl = ref(user.icon)

const phoneText = computed(() => {
  const phone = store.userInfo.cellPhone ?? ''
  if (!phone) return '未绑定'
  return phone.length === 11 ? `${phone.slice(0, 3)}****${phone.slice(7)}` : phone
})
const hasEmail = computed(() => Boolean(store.userInfo.email && store.userInfo.email.trim()))
const emailText = computed(() => store.userInfo.email || '未绑定')

/** 登录密码修改入口：当前可在「基本信息」里同时修改密码，安全设置暂留提示 */
const notImplemented = (): void => {
  getToast()?.add({ severity: 'info', summary: '请在「基本信息」标签页修改登录密码', life: 3000 })
}

// ---------------- 修改绑定手机号 ----------------
/**
 * 换绑手机号。
 *
 * 后端契约：`PUT /user/v2/users/phone`（`UpdatePhoneDTO`），身份由网关透传，
 * 前端只提交新号码。三条前端就能拦掉的错误在这里先拦，省一次往返、提示也更具体：
 * 格式（后端 `@Pattern` 也会校验）、与当前号码相同、未填写。
 *
 * ⚠️ **后端当前不校验短信验证码**（短信通道未接通），只校验格式与是否被占用。
 * 接入短信后这里要多一步「发送验证码 + 填入」，与注册页的流程一致。
 */
const [phoneDialog, { setTrue: openPhoneDialog, setFalse: closePhoneDialog }] = useBoolean(false)
const newPhone = ref('')

/** 与后端 `RegexConstants.PHONE_PATTERN` 一致；前端只做即时提示，最终以后端校验为准 */
const PHONE_PATTERN = /^1([38][0-9]|4[579]|5[0-3,5-9]|6[6]|7[0135678]|9[89])\d{8}$/

/**
 * 只刷新 store 里的用户信息，**不整页 reload**。
 *
 * 与「更新信息」那个入口的区别：那边保存后会 `location.reload()`（沿用老项目行为），
 * 但 reload 会把刚弹出的成功提示一起冲掉。换绑手机号只需要页面上那行「已绑定手机」更新，
 * 拉一次 `/v2/users/me` 就够，体验也更连贯。
 */
const refreshUserInfo = async (): Promise<void> => {
  const data = await getUserInfo()
  if (data?.code === 200 && data.data) {
    store.setUserInfo(data.data)
  }
}

const openPhoneEdit = (): void => {
  // 每次打开都清空，避免把上一次输到一半的号码带进来
  newPhone.value = ''
  openPhoneDialog()
}

const submitPhone = async (): Promise<void> => {
  const phone = newPhone.value.trim()
  if (!phone) {
    getToast()?.add({ severity: 'warn', summary: '请输入新的手机号', life: 3000 })
    return
  }
  if (!PHONE_PATTERN.test(phone)) {
    getToast()?.add({ severity: 'warn', summary: '手机号格式不正确', life: 3000 })
    return
  }
  if (phone === store.userInfo.cellPhone) {
    getToast()?.add({ severity: 'warn', summary: '新手机号与当前绑定的一致', life: 3000 })
    return
  }
  try {
    const res = await updatePhone(phone)
    if (res?.code === 200) {
      getToast()?.add({ severity: 'success', summary: '手机号修改成功', life: 3000 })
      closePhoneDialog()
      // 重新拉用户信息：换绑后 username 也跟着变了（后端把两者一起改），
      // 不刷新的话页面上还显示旧号码
      await refreshUserInfo()
    }
  } catch {
    // 拦截器已统一提示（号码被占用等业务错误也走这里）
  }
}

// ---------------- 绑定 / 修改 / 解绑邮箱 ----------------
/** 与后端 `RegexConstants.EMAIL_PATTERN` 一致 */
const EMAIL_PATTERN = /^[a-zA-Z0-9_-]+@[a-zA-Z0-9_-]+(\.[a-zA-Z0-9_-]+)+$/

const [emailDialog, { setTrue: openEmailDialog, setFalse: closeEmailDialog }] = useBoolean(false)
const newEmail = ref('')
const emailSubmitting = ref(false)

const openEmailEdit = (): void => {
  newEmail.value = store.userInfo.email ?? ''
  openEmailDialog()
}

const submitEmail = async (): Promise<void> => {
  const email = newEmail.value.trim()
  if (!email) {
    getToast()?.add({ severity: 'warn', summary: '请输入邮箱地址', life: 3000 })
    return
  }
  if (!EMAIL_PATTERN.test(email)) {
    getToast()?.add({ severity: 'warn', summary: '邮箱格式不正确', life: 3000 })
    return
  }
  if (email.toLowerCase() === (store.userInfo.email ?? '').trim().toLowerCase()) {
    getToast()?.add({ severity: 'warn', summary: '新邮箱与当前绑定的一致', life: 3000 })
    return
  }
  if (emailSubmitting.value) return
  emailSubmitting.value = true
  try {
    const res = await updateEmail(email)
    if (res?.code === 200) {
      getToast()?.add({
        severity: 'success',
        summary: hasEmail.value ? '邮箱修改成功' : '邮箱绑定成功',
        life: 3000,
      })
      closeEmailDialog()
      await refreshUserInfo()
    }
  } catch {
    // 拦截器已统一提示
  } finally {
    emailSubmitting.value = false
  }
}

const [unbindEmailDialog, { setTrue: openUnbindEmailDialog, setFalse: closeUnbindEmailDialog }] =
  useBoolean(false)
const unbindPassword = ref('')
const unbindingEmail = ref(false)

const openUnbindEmail = (): void => {
  unbindPassword.value = ''
  openUnbindEmailDialog()
}

const submitUnbindEmail = async (): Promise<void> => {
  if (unbindingEmail.value) return
  unbindingEmail.value = true
  try {
    const pwd = unbindPassword.value.trim()
    const res = await unbindEmail(pwd || undefined)
    if (res?.code === 200) {
      getToast()?.add({ severity: 'success', summary: '邮箱已解绑', life: 3000 })
      closeUnbindEmailDialog()
      await refreshUserInfo()
    }
  } catch {
    // 拦截器已统一提示（如密码不正确）
  } finally {
    unbindingEmail.value = false
  }
}

// ---------------- 头像上传 ----------------
// 用 getApiHost() 而不是 `proxy[env].host`：后者在生产构建下（MODE=production）
// 会因为键名对不上而返回 undefined，拼出 "undefined/ms/files" 这种静默错误的地址。
const uploadUrl = `${getApiHost()}/ms/files`

const fileInput = ref<HTMLInputElement | null>(null)
const [uploading, { setTrue: startUploading, setFalse: stopUploading }] = useBoolean(false)

const triggerUpload = (): void => {
  fileInput.value?.click()
}

const uploadFailed = (): void => {
  getToast()?.add({ severity: 'error', summary: '图片上传出错，请联系管理员', life: 3000 })
}

const onFileChange = async (event: Event): Promise<void> => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  const formData = new FormData()
  formData.append('file', file)

  startUploading()
  try {
    const res = await axios.post<{ code: number; data?: { path?: string } }>(uploadUrl, formData, {
      headers: { authorization: store.token },
    })

    if (res.data.code !== 200 || !res.data.data?.path) {
      uploadFailed()
      return
    }

    user.icon = res.data.data.path

    // 释放上一个本地预览地址，避免内存泄漏
    if (imageUrl.value.startsWith('blob:')) URL.revokeObjectURL(imageUrl.value)
    imageUrl.value = URL.createObjectURL(file)
  } catch {
    uploadFailed()
  } finally {
    stopUploading()
    // 清空 value，允许连续选择同一个文件
    input.value = ''
  }
}

// ---------------- 更新信息 ----------------
/** 更新信息提交标志（防重复点击） */
const saving = ref(false)

/**
 * 更新信息：保存成功后重新拉一次用户信息，并整页刷新。
 *
 * ⚠️ 后端 `PUT /user/v2/users` 走的是 `updateUserWithPassword`，
 * `UserFormDTO` 的 `oldPassword` / `password` 都标了 `@NotNull`：
 * **改昵称也必须把原密码与新密码一起传**，否则直接 400。所以这里先做非空校验。
 */
const updateUserInfoHandle = async (): Promise<void> => {
  if (user.oldPassword === '' || user.password === '') {
    getToast()?.add({
      severity: 'warn',
      summary: '修改信息需同时设置密码，请输入原密码与新密码',
      life: 3000,
    })
    return
  }
  if (saving.value) return

  saving.value = true
  try {
    await updateUserInfo({
      name: user.name,
      icon: user.icon,
      gender: user.gender,
      oldPassword: user.oldPassword,
      password: user.password,
    })

    const data = await getUserInfo()
    if (data?.code === 200 && data.data) {
      store.setUserInfo(data.data)
      // 老项目用 router.go(0) 整页刷新，这里等价于 location.reload()
      location.reload()
    }
  } catch {
    // 拦截器已统一提示
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div id="personal_MySet">
    <div
      class="mb-20px rounded-8px bg-white px-30px pt-20px pb-30px md:pr-120px max-md:(px-15px pb-20px)"
    >
      <CardsTitle class="marg-bt-40" title="个人设置" />

      <TableSwitchBar :data="tabData" @change-table="checkHandle" />

      <!-- 基本信息 -->
      <div v-if="act === 0" class="fx-sb pd-tp-30 max-md:(flex-col gap-y-20px)">
        <div class="min-w-0 flex-1">
          <div class="mb-40px flex items-center max-md:(flex-col items-start gap-y-8px)">
            <span class="inline-block w-80px leading-40px text-ink-3">昵称：</span>
            <InputText v-model="user.name" placeholder="请输入内容" class="max-md:w-full" />
          </div>

          <div class="mb-40px flex items-center max-md:(flex-col items-start gap-y-8px)">
            <span class="inline-block w-80px leading-40px text-ink-3">性别：</span>
            <RadioButtonGroup v-model="user.gender" class="flex flex-nowrap">
              <div class="marg-rt-20 flex items-center">
                <RadioButton input-id="gender-male" :value="0" />
                <label for="gender-male" class="ml-6px cursor-pointer">男</label>
              </div>
              <div class="flex items-center">
                <RadioButton input-id="gender-female" :value="1" />
                <label for="gender-female" class="ml-6px cursor-pointer">女</label>
              </div>
            </RadioButtonGroup>
          </div>

          <!--
            原密码 / 新密码：后端 `UserFormDTO` 的两个密码字段是 @NotNull，
            改资料必须一起提交（接口实现是 updateUserWithPassword），所以这里不能省。
          -->
          <div class="mb-40px flex items-center max-md:(flex-col items-start gap-y-8px)">
            <span class="inline-block w-80px leading-40px text-ink-3">原密码：</span>
            <InputText
              v-model="user.oldPassword"
              type="password"
              placeholder="请输入原密码"
              class="max-md:w-full"
            />
          </div>

          <div class="mb-40px flex items-center max-md:(flex-col items-start gap-y-8px)">
            <span class="inline-block w-80px leading-40px text-ink-3">新密码：</span>
            <InputText
              v-model="user.password"
              type="password"
              placeholder="请输入新密码"
              class="max-md:w-full"
            />
          </div>

          <div class="mb-40px flex items-center">
            <div class="w-146px" @click="updateUserInfoHandle">
              <span class="bt" :class="{ 'bt-dis': saving }">
                {{ saving ? '保存中…' : '更新信息' }}
              </span>
            </div>
          </div>
        </div>

        <!-- 头像 -->
        <div class="fx-cl-ct shrink-0">
          <img
            v-if="imageUrl"
            :src="imageUrl"
            alt=""
            class="h-100px w-100px rounded-full object-cover"
          />
          <div
            v-else
            class="h-100px w-100px rounded-full bg-surface-3 bg-center bg-no-repeat"
            :style="{ backgroundImage: `url(${avatarPlaceholder})`, backgroundSize: '90px 90px' }"
          />
          <div
            class="mt-20px w-114px cursor-pointer rounded-20px bg-surface-3 py-5px text-center ft-14 text-ink hover:bg-surface-6"
            @click="triggerUpload"
          >
            {{ uploading ? '上传中…' : '上传头像' }}
          </div>
          <input
            ref="fileInput"
            type="file"
            accept="image/*"
            class="hidden"
            @change="onFileChange"
          />
        </div>
      </div>

      <!-- 安全设置 -->
      <div v-else class="pd-tp-30 ft-14">
        <div class="security-setting-row">
          <div><span class="marg-rt-10">登录密码</span> 当前密码强度：</div>
          <button
            type="button"
            class="security-setting-action font-bt"
            aria-label="修改登录密码"
            @click="notImplemented"
          >
            修改
          </button>
        </div>
        <div class="security-setting-row">
          <div><span class="marg-rt-10">绑定手机</span> 已绑定手机：{{ phoneText }}</div>
          <button
            type="button"
            class="security-setting-action font-bt"
            aria-label="修改绑定手机"
            @click="openPhoneEdit"
          >
            修改
          </button>
        </div>
        <div class="security-setting-row">
          <div><span class="marg-rt-10">绑定邮箱</span> 已绑定邮箱：{{ emailText }}</div>
          <div class="flex items-center gap-10px">
            <button
              type="button"
              class="security-setting-action font-bt"
              :aria-label="hasEmail ? '修改绑定邮箱' : '绑定邮箱'"
              @click="openEmailEdit"
            >
              {{ hasEmail ? '修改' : '去绑定' }}
            </button>
            <button
              v-if="hasEmail"
              type="button"
              class="security-setting-action text-danger! font-bt"
              aria-label="解绑邮箱"
              @click="openUnbindEmail"
            >
              去解绑
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 修改绑定手机号：后端当前不校验短信验证码，只校验格式与是否被占用 -->
    <Dialog
      :visible="phoneDialog"
      modal
      :draggable="false"
      header="修改绑定手机号"
      :style="{ width: '420px' }"
      @update:visible="closePhoneDialog"
    >
      <div class="ft-14 text-dim-1">
        <p class="mb-12px">当前绑定：{{ phoneText }}</p>
        <InputText
          v-model="newPhone"
          type="tel"
          :maxlength="11"
          placeholder="请输入新的手机号"
          class="w-full"
          @keyup.enter="submitPhone"
        />
        <p class="mt-8px text-12px text-ink-3">
          修改后登录账号（用户名）会同步变更为新手机号，下次请用新号码登录。
        </p>
      </div>
      <template #footer>
        <div class="flex justify-end gap-10px">
          <span class="bt bt-round bg-ink-7! text-14px! leading-28px!" @click="closePhoneDialog">
            取消
          </span>
          <span class="bt bt-round text-14px! leading-28px!" @click="submitPhone">确定</span>
        </div>
      </template>
    </Dialog>

    <!-- 绑定 / 修改邮箱 -->
    <Dialog
      :visible="emailDialog"
      modal
      :draggable="false"
      :header="hasEmail ? '修改绑定邮箱' : '绑定邮箱'"
      :style="{ width: '420px' }"
      @update:visible="closeEmailDialog"
    >
      <div class="ft-14 text-dim-1">
        <p v-if="hasEmail" class="mb-12px">当前绑定：{{ emailText }}</p>
        <InputText
          v-model="newEmail"
          type="email"
          :maxlength="128"
          placeholder="请输入邮箱地址，例如 student@example.com"
          class="w-full"
          @keyup.enter="submitEmail"
        />
      </div>
      <template #footer>
        <div class="flex justify-end gap-10px">
          <span class="bt bt-round bg-ink-7! text-14px! leading-28px!" @click="closeEmailDialog">
            取消
          </span>
          <span
            class="bt bt-round text-14px! leading-28px!"
            :class="{ 'bt-dis': emailSubmitting }"
            @click="submitEmail"
          >
            {{ emailSubmitting ? '提交中…' : '确定' }}
          </span>
        </div>
      </template>
    </Dialog>

    <!-- 解绑邮箱确认（可选填写当前密码做二次身份校验） -->
    <Dialog
      :visible="unbindEmailDialog"
      modal
      :draggable="false"
      header="解绑邮箱"
      :style="{ width: '420px' }"
      @update:visible="closeUnbindEmailDialog"
    >
      <div class="ft-14 text-dim-1">
        <p class="mb-12px">
          确定要解绑当前邮箱 <strong class="text-ink">{{ emailText }}</strong> 吗？
        </p>
        <InputText
          v-model="unbindPassword"
          type="password"
          placeholder="请输入当前登录密码（可选，填写将做密码校验）"
          class="w-full"
          @keyup.enter="submitUnbindEmail"
        />
      </div>
      <template #footer>
        <div class="flex justify-end gap-10px">
          <span
            class="bt bt-round bg-ink-7! text-14px! leading-28px!"
            @click="closeUnbindEmailDialog"
          >
            取消
          </span>
          <span
            class="bt bt-round text-14px! leading-28px!"
            :class="{ 'bt-dis': unbindingEmail }"
            @click="submitUnbindEmail"
          >
            {{ unbindingEmail ? '解绑中…' : '确认解绑' }}
          </span>
        </div>
      </template>
    </Dialog>
  </div>
</template>

<style scoped lang="scss">
.security-setting-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  min-height: 60px;
  padding-block: 10px;
  overflow-wrap: anywhere;
}

.security-setting-row + .security-setting-row {
  border-top: 1px solid var(--color-background2);
}

.security-setting-action {
  flex-shrink: 0;
  padding: 6px 8px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  font-size: inherit;
}

.security-setting-action:focus-visible {
  outline: 2px solid var(--color-main);
  outline-offset: 2px;
}
</style>
