<script setup lang="ts">
/**
 * 回复框（迁移自 tj-protal/src/pages/ask/components/ReplayForm.vue）
 *
 * 只负责收集「内容 + 是否匿名」，点「评论」后把数据 emit 给父组件去提交，
 * 提交逻辑仍留在 askDetails 里（与老项目一致）。
 */
import { computed, ref } from 'vue'

import Checkbox from 'primevue/checkbox'
import Textarea from 'primevue/textarea'

import defaultAvatar from '@/assets/anonymity.png'
import type { CommentPayload } from '@/pages/ask/types/askDetail'
import { useUserStore } from '@/stores/user'

withDefaults(
  defineProps<{
    /** 被回复人昵称，用于 placeholder */
    name?: string
  }>(),
  { name: '' },
)

const emit = defineEmits<{ (e: 'commentHandle', payload: CommentPayload): void }>()

const userStore = useUserStore()

const description = ref('')
const anonymity = ref(false)

/** 内容非空才能提交（老项目的 isSend 规则） */
const isSend = computed(() => description.value.trim() !== '')

const answerHandle = (): void => {
  if (!isSend.value) return
  emit('commentHandle', { content: description.value, anonymity: anonymity.value })
  // 提交后清空，父组件负责真正的请求
  description.value = ''
  anonymity.value = false
}
</script>

<template>
  <div class="mb-20px rounded-8px bg-white px-30px py-20px text-14px max-md:px-15px">
    <div class="flex">
      <img
        :src="userStore.userInfo.icon || defaultAvatar"
        alt=""
        class="mr-10px h-24px w-24px rounded-full object-cover"
      />

      <div class="min-w-0 flex-1">
        <Textarea
          v-model="description"
          :rows="6"
          :maxlength="500"
          class="w-full"
          :placeholder="`回复：${name}`"
        />
        <small class="text-ink-3">{{ description.length }}/500</small>

        <div class="fx-sb mt-20px items-center">
          <div class="flex items-center gap-8px">
            <Checkbox v-model="anonymity" binary input-id="replay-anonymity" />
            <label for="replay-anonymity" class="cursor-pointer">匿名</label>
          </div>

          <span
            class="bt bt-round w-103px text-14px! leading-32px!"
            :class="!isSend ? 'bg-ink-7! cursor-not-allowed!' : ''"
            @click="answerHandle"
          >
            评论
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
