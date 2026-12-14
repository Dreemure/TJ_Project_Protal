<script setup lang="ts">
import type { FaqItem } from '@/pages/classDetails/types/courseDetail'

defineProps<{ data: FaqItem[] }>()
</script>

<template>
  <section class="rounded-12px bg-white p-18px md:p-22px">
    <h2 class="mb-8px text-18px font-600">常见问题</h2>

    <details v-for="item in data" :key="item.ask" class="course-question">
      <summary>
        {{ item.ask }}
        <i class="pi pi-angle-down" aria-hidden="true"></i>
      </summary>
      <p>{{ item.answer }}</p>
    </details>
  </section>
</template>

<style scoped lang="scss">
.course-question + .course-question {
  border-block-start: 1px solid var(--color-background2);
}

.course-question summary {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.6rem;
  padding: 0.7rem 0;
  list-style: none;
  font-size: 0.86rem;
  cursor: pointer;
}

.course-question summary::-webkit-details-marker {
  display: none;
}

.course-question summary:hover,
.course-question[open] summary {
  color: var(--color-active);
}

.course-question[open] i {
  transform: rotate(180deg);
}

.course-question p {
  padding-bottom: 0.7rem;
  color: var(--color-ft2);
  font-size: 0.82rem;
  line-height: 1.65;
}
</style>
