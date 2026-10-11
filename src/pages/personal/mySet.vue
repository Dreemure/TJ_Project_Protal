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
import InputText from 'primevue/inputtext'
import RadioButton from 'primevue/radiobutton'
import RadioButtonGroup from 'primevue/radiobuttongroup'
import { computed, reactive, ref } from 'vue'
import { useBoolean } from 'vue-hooks-plus'

import { getUserInfo, updateUserInfo } from '@/api/user'
import avatarPlaceholder from '@/assets/icon_touxiang.png'
import { usePageSeo } from '@/composables/usePageSeo'
import TableSwitchBar from '@/components/TableSwitchBar.vue'
import proxy from '@/config/proxy'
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
const emailText = computed(() => store.userInfo.email || '未绑定')

const changeHandle = (): void => {
  getToast()?.add({ severity: 'info', summary: '功能暂未实现, 请耐心等待！', life: 3000 })
}

// ---------------- 头像上传 ----------------
const env = (import.meta.env.MODE || 'development') as keyof typeof proxy
const uploadUrl = `${proxy[env].host}/ms/files`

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
        <div class="fx-sb divider-b leading-69px max-md:(flex-wrap gap-y-8px leading-40px)">
          <div><span class="marg-rt-10">登录密码</span> 当前密码强度：</div>
          <span class="font-bt" @click="changeHandle">修改</span>
        </div>
        <div class="fx-sb divider-b leading-69px max-md:(flex-wrap gap-y-8px leading-40px)">
          <div><span class="marg-rt-10">绑定手机</span> 已绑定手机：{{ phoneText }}</div>
          <span class="font-bt" @click="changeHandle">修改</span>
        </div>
        <div class="fx-sb divider-b leading-69px max-md:(flex-wrap gap-y-8px leading-40px)">
          <div><span class="marg-rt-10">绑定邮箱</span> 已绑定邮箱：{{ emailText }}</div>
          <span class="font-bt" @click="changeHandle">去解绑</span>
        </div>
      </div>
    </div>
  </div>
</template>
