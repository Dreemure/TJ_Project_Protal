<script setup lang="ts">
/**
 * 回复表单（迁移自 tj-protal/src/pages/pay/components/ReplayForm.vue）
 *
 * 注意：老项目把它放在 `pages/pay/components/` 下，但它其实属于问答场景，
 * 与支付无关（提问 / 问答详情页的「回复」输入区）。迁移时保持原路径与原组件名，
 * 以免调用方找不到；逻辑与文案与老项目一致。
 *
 * 修复的老项目 bug：
 *   1. `store.getUserInfo.icon` —— 新项目的 `UserDetailVO` 里头像就是 `icon`（老前端猜的
 *      `avatar` 后端不返回），且旧写法在 store 未就绪时会直接抛错；这里加了默认头像兜底。
 *   2. `isSend` 只用来切换按钮样式，点击仍然会派发空内容；这里真正禁用空提交。
 *   3. 老项目 `params` 里 `answerId` 重复声明、`ruleFormRef` 未使用，已清理。
 */
import { computed, reactive, ref } from 'vue'

import Checkbox from 'primevue/checkbox'
import Textarea from 'primevue/textarea'

import defaultAvatar from '@/assets/icon.jpeg'
import { useUserStore } from '@/stores/user'

/** 提交给父级的回复参数（字段名沿用老项目，父级无需改动） */
export interface AnswerParams {
  questionId: string
  content: string
  anonymity: boolean
}

const props = withDefaults(
  defineProps<{
    /** 被回复对象的名称，用于 placeholder */
    name?: string
    /** 当前问题的 id */
    askInfoId?: string
  }>(),
  {
    name: '',
    askInfoId: '',
  },
)

const emit = defineEmits<{
  (e: 'commentHandle', params: AnswerParams): void
}>()

const userStore = useUserStore()

/** 回复内容 */
const description = ref('')
/** 是否匿名 */
const anonymity = ref(false)

/** 头像：store 里没有就用默认头像，避免出现空 src（`UserDetailVO` 里头像字段是 `icon`） */
const avatar = computed(() => userStore.userInfo.icon || defaultAvatar)

/** 有内容才允许提交 */
const canSubmit = computed(() => description.value.trim() !== '')

/** 提交回复：内容为空直接忽略（老项目会派发空内容，导致后端报错） */
const answerHandle = (): void => {
  if (!canSubmit.value) return

  const params: AnswerParams = {
    questionId: props.askInfoId,
    content: description.value,
    anonymity: anonymity.value,
  }
  emit('commentHandle', params)
  description.value = ''
}
</script>

<template>
  <div class="mb-20px rounded-8px bg-white px-20px py-20px text-14px md:px-30px">
    <div class="flex">
      <img :src="avatar" alt="" class="mr-10px h-24px w-24px shrink-0 rounded-full object-cover" />

      <div class="min-w-0 flex-1">
        <Textarea
          v-model="description"
          rows="6"
          :maxlength="500"
          class="w-full text-14px"
          :placeholder="`回复：${name}`"
        />
        <!-- 老项目用 el-input 的 show-word-limit 显示字数，PrimeVue 没有对应能力，这里自己渲染 -->
        <div class="mt-4px text-right text-12px text-ink-3">{{ description.length }}/500</div>

        <div class="fx-sb fx-al-ct">
          <div class="flex items-center gap-8px">
            <Checkbox v-model="anonymity" binary input-id="replay-anonymity" />
            <label for="replay-anonymity" class="cursor-pointer text-14px text-ink-3">
              匿名提问
            </label>
          </div>

          <span
            class="bt h-32px w-103px rounded-25px text-14px leading-32px"
            :class="{ 'bt-dis': !canSubmit }"
            @click="answerHandle"
          >
            评论
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
