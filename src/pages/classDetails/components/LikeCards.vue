<script setup lang="ts">
import type { CourseVO } from '@/api/class'
import CourseCover from '@/components/CourseCover.vue'

defineProps<{ data: CourseVO[] }>()

function priceOf(course: CourseVO): string {
  const price = Number(course.price) || 0
  return price > 0 ? '¥' + (price / 100).toFixed(2) : '免费'
}
</script>

<template>
  <section class="rounded-12px bg-white p-18px md:p-22px">
    <h2 class="mb-8px text-18px font-600">相关课程</h2>

    <ul class="related-courses">
      <li v-for="course in data" :key="course.id">
        <router-link :to="{ path: '/classDetails', query: { id: String(course.id) } }">
          <CourseCover :src="course.coverUrl" lazy class="h-52px w-78px shrink-0 rounded-6px" />
          <span class="min-w-0">
            <strong class="block break-words text-14px font-600">{{ course.name }}</strong>
            <span class="mt-3px block text-12px text-danger">{{ priceOf(course) }}</span>
          </span>
        </router-link>
      </li>
    </ul>
  </section>
</template>

<style scoped lang="scss">
.related-courses li + li {
  border-block-start: 1px solid var(--color-background2);
}

.related-courses a {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.65rem 0;
  color: var(--color-font1);
}

.related-courses a:hover {
  color: var(--color-active);
}
</style>
