<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{ src?: string; lazy?: boolean }>()
const defaultCoverPattern = /^\/img-tx\/default-cover-url\.jpg(?:[?#]|$)/i
const failedUrl = ref('')
const imageUrl = computed(() => props.src?.trim() ?? '')
const showImage = computed(() => {
  const url = imageUrl.value
  return url.length > 0 && !defaultCoverPattern.test(url) && failedUrl.value !== url
})
</script>

<template>
  <div class="course-cover grid overflow-hidden bg-surface-5" aria-hidden="true">
    <img
      v-if="showImage"
      :key="imageUrl"
      class="block h-full w-full object-cover"
      :src="imageUrl"
      :loading="lazy ? 'lazy' : 'eager'"
      alt=""
      @error="failedUrl = imageUrl"
    />
    <div v-else class="course-cover__fallback grid h-full w-full place-items-center text-active">
      <i class="pi pi-book grid min-w-24px place-items-center"></i>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.course-cover {
  container-type: inline-size;
}

.course-cover__fallback {
  background:
    radial-gradient(circle at 83% 8%, #fff9 0 18%, transparent 18.5%),
    linear-gradient(140deg, #edf5ff, #d7e8ff);
}

.course-cover__fallback i {
  width: 23cqi;
  aspect-ratio: 1;
  border: 1px solid #fff;
  border-radius: 25%;
  background: #ffffffa6;
  font-size: clamp(14px, 9cqi, 38px);
}
</style>
