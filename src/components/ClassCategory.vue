<script setup lang="ts">
import { computed, ref } from 'vue'

import type { Id } from '@/api/types'

import type { CategoryNode } from './types'

withDefaults(
  defineProps<{
    data?: CategoryNode[]
    type?: 'float' | 'home'
  }>(),
  { data: () => [] },
)

const activeCategory = ref<CategoryNode>()
const detailList = computed(() => activeCategory.value?.children ?? [])
const closeDetails = (): void => {
  activeCategory.value = undefined
}
const closeOnBlur = (event: FocusEvent): void => {
  if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) {
    closeDetails()
  }
}

const searchTarget = (type: string, id: Id) => ({
  path: '/classSearch',
  query: { type, id: String(id) },
})
</script>

<template>
  <div
    class="relative text-14px"
    :class="{ 'category--home': type === 'home', 'category--float': type === 'float' }"
    @mouseleave="closeDetails"
    @focusout="closeOnBlur"
    @keydown.esc="closeDetails"
  >
    <div class="category-list">
      <div
        v-for="item in data"
        :key="item.id"
        class="category-row"
        :class="{ 'category-row--active': activeCategory?.id === item.id }"
        @pointerenter="$event.pointerType === 'mouse' && (activeCategory = item)"
      >
        <div class="flex items-center justify-between gap-2">
          <RouterLink class="category-link" :to="searchTarget('categoryIdLv1', item.id)">
            {{ item.name }}
          </RouterLink>
          <button
            v-if="item.children?.length"
            type="button"
            class="category-expand"
            :aria-label="item.name + ' 分类'"
            :aria-expanded="activeCategory?.id === item.id"
            @click="activeCategory = activeCategory?.id === item.id ? undefined : item"
          >
            <img src="@/assets/icon_more.png" alt="" class="size-20px" />
          </button>
        </div>
        <div v-if="item.children?.length" class="category-summary">
          <template v-for="(child, index) in item.children.slice(0, 2)" :key="child.id">
            <span v-if="index > 0"> / </span>
            <RouterLink class="category-link" :to="searchTarget('categoryIdLv2', child.id)">
              {{ child.name }}
            </RouterLink>
          </template>
        </div>
      </div>
    </div>

    <div v-show="detailList.length" class="category-details">
      <div v-for="item in detailList" :key="item.id" class="category-group">
        <RouterLink class="category-link font-600" :to="searchTarget('categoryIdLv2', item.id)">
          {{ item.name }} :
        </RouterLink>
        <div class="flex min-w-0 flex-wrap gap-2">
          <RouterLink
            v-for="child in item.children"
            :key="child.id"
            class="category-link category-leaf"
            :to="searchTarget('categoryIdLv3', child.id)"
          >
            {{ child.name }}
          </RouterLink>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.category-list,
.category-details {
  background-color: var(--color-white);
  border-radius: 8px;
}

.category-list {
  overflow: hidden;
}

.category--float .category-list,
.category-details {
  box-shadow: 0 8px 24px rgb(25 35 43 / 14%);
}

.category-row {
  padding: 14px 16px;
}

.category-row--active {
  background-color: var(--color-background5);
}

.category-expand {
  display: grid;
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  place-items: center;
  border: 0;
  border-radius: 4px;
  background: transparent;
}

.category-link {
  color: inherit;
}

.category-link:hover,
.category-link:focus-visible {
  color: inherit;
  text-decoration: underline;
}

.category-summary {
  margin-top: 6px;
  font-size: 12px;
  color: var(--color-font3);
}

.category-details {
  position: absolute;
  top: 0;
  left: 100%;
  width: min(34rem, 65vw);
  max-height: 24rem;
  overflow: auto;
  padding: 16px 20px;
}

.category-group {
  display: grid;
  grid-template-columns: minmax(75px, 7.5rem) minmax(0, 1fr);
  align-items: baseline;
  gap: 10px;
  padding-block: 6px;
}

.category-group > .category-link {
  color: var(--color-font3);
}

.category-leaf {
  padding: 3px 8px;
  border-radius: 4px;
}

.category-leaf:hover,
.category-leaf:focus-visible {
  background-color: var(--color-background5);
}

.category--float .category-list {
  width: 236px;
}

@media (min-width: 768px) {
  .category--home .category-details {
    width: min(34rem, calc(100cqw - var(--home-sidebar-width)));
  }
}

@media (max-width: 767px) {
  .category-details {
    position: static;
    width: 100%;
    margin-top: 8px;
    padding: 12px 16px;
  }
}
</style>
