<script setup lang="ts">
import { ref } from 'vue'

import { sameId, type Id } from '@/api/types'
import Empty from '@/components/Empty.vue'
import type { CategoryNode } from '@/components/types'
import { useI18n } from '@/locales'

const MAX_INTEREST = 6
const { t } = useI18n()

defineProps<{ data: CategoryNode[]; disabled?: boolean }>()
const selected = defineModel<Id[]>({ required: true })
const limitReached = ref(false)

const isActive = (id: Id) => selected.value.some((item) => sameId(item, id))

const toggle = (id: Id): void => {
  if (isActive(id)) {
    selected.value = selected.value.filter((item) => !sameId(item, id))
    limitReached.value = false
  } else if (selected.value.length < MAX_INTEREST) {
    selected.value = [...selected.value, id]
  } else {
    limitReached.value = true
  }
}
</script>

<template>
  <Empty v-if="data.length === 0" :desc="t('main.emptyInterest')" />
  <div v-else class="grid gap-5">
    <div v-for="item in data" :key="item.id" class="grid gap-2">
      <h3 class="text-14px font-600">{{ item.name }}</h3>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="child in item.children"
          :key="child.id"
          type="button"
          class="interest-chip"
          :aria-pressed="isActive(child.id)"
          :disabled="disabled"
          @click="toggle(child.id)"
        >
          {{ child.name }}
        </button>
      </div>
    </div>
    <p v-if="limitReached" role="status" class="ft-12 ft-cl-err">
      {{ t('main.interestLimitMessage', { count: MAX_INTEREST }) }}
    </p>
  </div>
</template>

<style scoped lang="scss">
.interest-chip {
  min-height: 34px;
  padding: 4px 14px;
  border: 0;
  border-radius: 18px;
  background: var(--color-background5);
  color: var(--color-font1);
  font-size: 14px;
}

.interest-chip:hover,
.interest-chip[aria-pressed='true'] {
  background: #d5e8ff;
  color: var(--color-main);
}
</style>
