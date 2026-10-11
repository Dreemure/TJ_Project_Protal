<script setup lang="ts">
/**
 * 课程分类（迁移自 tj-protal/src/components/ClassCategory.vue）
 *
 * 两种形态：
 *   - 默认（首页侧栏）：左侧一级分类列表 + 悬浮出右侧二/三级面板
 *   - type="float"（头部下拉）：一级列表带阴影与箭头，面板同样悬浮
 */
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'

import type { Id } from '@/api/types'

import type { CategoryNode } from './types'

const props = withDefaults(
  defineProps<{
    /** 分类树 */
    data?: CategoryNode[]
    /** `float` 表示头部下拉形态 */
    type?: string
  }>(),
  {
    data: () => [],
    type: '',
  },
)

const router = useRouter()

const isFloat = computed(() => props.type === 'float')
/** 是否展示右侧二/三级面板 */
const isDetails = ref(false)
/** 当前悬浮的一级分类下的子分类 */
const detailList = ref<CategoryNode[]>([])

/** 鼠标滑过：切换面板数据并展开 */
const mouseoverHandle = (children?: CategoryNode[]): void => {
  if (children) {
    detailList.value = children
  }
  isDetails.value = true
}

/** 鼠标移出：收起面板 */
const mouseoutHandle = (): void => {
  isDetails.value = false
}

/** 跳转到课程搜索页，沿用老项目的 query 契约 */
const goSearch = (type: string, id?: Id): void => {
  if (id === undefined) return
  router.push({ path: '/classSearch', query: { type, id: String(id) } })
}
</script>

<template>
  <div class="relative text-14px">
    <div @mouseleave="mouseoutHandle">
      <!-- 一级分类列表 -->
      <div
        class="overflow-hidden max-md:(w-full! min-h-0! overflow-visible)"
        :class="
          isFloat
            ? 'w-236px min-h-388px overflow-visible rounded-8px shadow-[0_4px_6px_2px_rgba(108,112,118,0.17)] bg-white'
            : 'h-388px'
        "
      >
        <div
          v-for="(item, index) in data"
          :key="item.id"
          class="h-78px p-15px border-b border-solid border-[#EEEEEE] cursor-pointer transition-colors hover:bg-surface-2 max-md:(h-auto py-10px)"
          :class="{
            'rounded-t-8px': index === 0,
            'rounded-b-8px': index === 4,
          }"
          @mouseover="mouseoverHandle(item.children)"
        >
          <div class="fx-sb">
            <div class="font-bt2" @click="goSearch('categoryIdLv1', item.id)">
              {{ item.name }}
            </div>
            <img src="@/assets/icon_more.png" alt="" class="w-20px h-20px" />
          </div>
          <!-- 二级分类前两个 -->
          <div v-if="item.children?.length" class="pt-8px text-12px ft-cl-des">
            <span
              class="font-bt2 ft-cl-des"
              @click="goSearch('categoryIdLv2', item.children[0]?.id)"
            >
              {{ item.children[0]?.name }}
            </span>
            <span v-if="item.children.length > 1"> / </span>
            <span
              v-if="item.children.length > 1"
              class="font-bt2 ft-cl-des"
              @click="goSearch('categoryIdLv2', item.children[1]?.id)"
            >
              {{ item.children[1]?.name }}
            </span>
          </div>
        </div>
      </div>

      <!-- 二/三级分类详情面板 -->
      <div
        v-show="isDetails"
        class="absolute top-0 left-236px w-537px h-388px overflow-hidden rounded-8px bg-white p-20px pr-30px shadow-[0_4px_6px_2px_rgba(108,112,118,0.17)] max-md:(static! mt-10px w-full! h-auto! p-12px)"
        @mouseover="mouseoverHandle()"
      >
        <div class="h-360px max-md:h-auto">
          <div v-for="item in detailList" :key="item.id" class="flex pb-10px font-600">
            <span
              class="font-bt2 inline-block w-120px shrink-0"
              @click="goSearch('categoryIdLv2', item.id)"
            >
              {{ item.name }} :
            </span>
            <div class="flex-1">
              <span
                v-for="child in item.children"
                :key="child.id"
                class="font-bt2 mr-0 mb-10px inline-block cursor-pointer border-r border-solid border-ink-5 px-10px leading-16px last:border-r-0 font-400"
                @click="goSearch('categoryIdLv3', child.id)"
              >
                {{ child.name }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
