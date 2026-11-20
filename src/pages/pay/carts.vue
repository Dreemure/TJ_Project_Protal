<script setup lang="ts">
/**
 * 我的购物车（迁移自 tj-protal/src/pages/pay/carts.vue）
 *
 * 与老项目的差异：
 *   1. `el-checkbox-group` → PrimeVue `CheckboxGroup` + `Checkbox`（`binary` 用于全选）；
 *   2. 桌面是表格行，`md` 以下改成卡片列表（老项目固定 1220px 会横向溢出）；
 *   3. 老项目取 `res.data.msg` 作错误文案（实际在 `res.msg` 上），这里不再自己弹错，
 *      统一交给 request 拦截器，避免一次失败弹两条提示；
 *   4. 老项目没有 loading，空购物车直接白屏，这里补 `loading` + 空状态；
 *   5. 购物车列表交给 `useRequest`（`formatResult: unwrapData` 解包），
 *      loading / data / error 全由 hook 管理；删除是动作类请求，直接调用接口。
 */
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'

import { useRequest } from 'vue-hooks-plus'

import Checkbox from 'primevue/checkbox'
import CheckboxGroup from 'primevue/checkboxgroup'
import Skeleton from 'primevue/skeleton'

import { delCarts, getCarts } from '@/api/order'
import { sameId, unwrapData } from '@/api/types'
import type { Id } from '@/api/types'
import cartEmptyImage from '@/assets/img_gouwuche.png'
import CourseCover from '@/components/CourseCover.vue'
import { usePageSeo } from '@/composables/usePageSeo'
import type { CartItem } from '@/pages/pay/types/cart'
import { getConfirm, getToast } from '@/utils/primevue-feedback'

const router = useRouter()

// ===== 状态 =====
/** 勾选的购物车项 id（雪花号是字符串，所以是 Id） */
const checkedList = ref<Id[]>([])
/** 是否全选（绑定在 Checkbox 的 v-model 上，不能用只读的 useBoolean） */
const checkAll = ref(false)

// ===== 数据请求 =====
/**
 * 拉取购物车：原来在 onMounted 里无条件调用 → 默认自动执行。
 * 失败时把 data 清回 undefined 并清空勾选，页面走空状态（等价重构前的 catch 分支）。
 */
const cartsRequest = useRequest(() => getCarts(), {
  // 写成箭头函数而不是直接传 unwrapData：这里下面的 onSuccess 要按解包结果推导 list 的类型，
  // 直接传泛型函数会让 TS 推不出 TFormat（退化成 {}）
  formatResult: (res) => unwrapData(res),
  onSuccess: (list) => {
    // 列表变化后清掉已经不存在的勾选项，避免合计金额算到脏数据
    // （id 可能是字符串 / 数字，统一按字符串比对）
    const ids = new Set((list ?? []).filter((item) => !item.expired).map((item) => String(item.id)))
    checkedList.value = checkedList.value.filter((id) => ids.has(String(id)))
    syncCheckAll()
  },
  onError: () => {
    // 拦截器已统一 toast，这里只需保证不崩
    cartsRequest.mutate(() => undefined)
    checkedList.value = []
    syncCheckAll()
  },
})
const { loading, refreshAsync: refreshCarts } = cartsRequest

/** 购物车列表；`data` 首屏是 undefined，沿用空数组兜底 */
const carts = computed<CartItem[]>(() => cartsRequest.data.value ?? [])

// ===== 计算属性 =====
/** 可参与结算的项（已失效课程不能下单） */
const selectableItems = computed<CartItem[]>(() => carts.value.filter((item) => !item.expired))

/** 合计金额（分）：只统计勾选项 */
const totalAmount = computed<number>(() =>
  selectableItems.value
    .filter((item) => checkedList.value.some((id) => sameId(id, item.id)))
    .reduce((sum, item) => sum + normalizeAmount(item.nowPrice), 0),
)

/** 全选是否为半选状态 */
const isIndeterminate = computed<boolean>(
  () => checkedList.value.length > 0 && checkedList.value.length < selectableItems.value.length,
)

// ===== 工具函数 =====
/** 接口字段缺失时按 0 处理，避免 NaN 渗进模板 */
const normalizeAmount = (value: number | undefined): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : 0

/** 分 -> 元，保留两位 */
const toYuan = (value: number | undefined): string => (normalizeAmount(value) / 100).toFixed(2)

/** 单门课比加入时便宜了多少（分），不低于 0 */
const savedAmount = (item: CartItem): number =>
  Math.max(normalizeAmount(item.price) - normalizeAmount(item.nowPrice), 0)

/** 根据勾选情况同步「全选」状态 */
const syncCheckAll = (): void => {
  checkAll.value =
    selectableItems.value.length > 0 && checkedList.value.length === selectableItems.value.length
}

// ===== 交互 =====
/** 全选 / 取消全选：已失效课程不参与 */
const handleCheckAllChange = (checked: boolean): void => {
  checkedList.value = checked ? selectableItems.value.map((item) => item.id) : []
  checkAll.value = checked
}

/** 勾选变化后同步全选态 */
const handleCheckedChange = (): void => {
  syncCheckAll()
}

/**
 * 真正执行删除。
 * 删除是动作类请求（成功后重新拉列表，等价重构前的 `await getCartsData()`），直接调用接口即可；
 * 不套 `useLockFn`：它是「整组件一把锁」，会在某一行删除在途时把其它行的点击一起丢掉。
 */
const doDelete = async (ids: Id[]): Promise<void> => {
  try {
    const res = await delCarts(ids)
    if (res?.code === 200) {
      getToast()?.add({
        severity: 'success',
        summary: '成功',
        detail: '课程删除成功',
        life: 3000,
      })
      await refreshCarts()
    }
  } catch {
    // 拦截器已统一 toast
  }
}

/** 删除：单项传 id，'all' 传当前勾选 */
const delHandle = (item: CartItem | 'all'): void => {
  const params: Id[] = item === 'all' ? [...checkedList.value] : [item.id]
  if (params.length === 0) {
    getToast()?.add({
      severity: 'error',
      summary: '提示',
      detail: '请选择操作课程',
      life: 3000,
    })
    return
  }

  getConfirm()?.require({
    message: '确定要删除选中的课程吗？',
    header: '提示',
    icon: 'pi pi-exclamation-triangle',
    acceptLabel: '确定',
    rejectLabel: '取消',
    accept: () => {
      void doDelete(params)
    },
    reject: () => {},
  })
}

/** 去结算：把勾选课程的 courseId 拼到 query 上（契约见 docs/migration-conventions.md 第 8 节） */
const goSettlement = (): void => {
  const list = selectableItems.value.filter((item) =>
    checkedList.value.some((id) => sameId(id, item.id)),
  )
  if (list.length === 0) {
    getToast()?.add({
      severity: 'error',
      summary: '提示',
      detail: '请选择要结算的课程',
      life: 3000,
    })
    return
  }

  const courseIds = list.map((item) => String(item.courseId)).join(',')
  router.push({ path: '/pay/settlement', query: { courseIds } })
}

// ===== SEO =====
// 购物车属于受保护页面：不索引、不跟踪、不留快照
usePageSeo({
  title: '我的购物车',
  description:
    '天机学堂购物车，管理你选中的Java、前端、Python、大数据、人工智能等IT课程，支持合并下单与优惠券抵扣。',
  // canonical 指向购物车真实路由（旧值 /cart 并非本页地址）
  canonicalPath: '/pay/carts',
  indexing: 'protected',
})
</script>

<template>
  <div class="container mt-20px">
    <!-- 我的购物车-列表 - start -->
    <div class="mb-20px rounded-8px bg-white px-16px py-20px md:p-30px">
      <div class="mb-20px text-18px font-600 md:mb-28px md:text-20px">
        我的购物车
        <span class="ml-5px text-14px font-400 text-ink-3">共{{ carts.length }}门课程</span>
      </div>

      <!-- 加载中 -->
      <div v-if="loading" class="fx-fd-col gap-16px">
        <div v-for="index in 3" :key="index" class="flex items-center gap-16px">
          <Skeleton shape="circle" size="1.5rem" />
          <Skeleton width="120px" height="68px" />
          <Skeleton width="40%" height="1rem" />
        </div>
      </div>

      <!-- 有数据 -->
      <template v-else-if="carts.length > 0">
        <div class="cart-grid cart-grid--header font-500">
          <span>课程名称</span>
          <span>单价（元）</span>
          <span>操作</span>
        </div>
        <CheckboxGroup
          v-model="checkedList"
          :pt="{ root: { style: { display: 'block' } } }"
          @update:model-value="handleCheckedChange"
        >
          <div v-for="item in carts" :key="item.id" class="cart-grid cart-row text-14px">
            <div class="cart-course">
              <Checkbox :value="item.id" :disabled="item.expired" :aria-label="item.courseName" />
              <CourseCover :src="item.coverUrl" lazy class="cart-cover shrink-0 rounded-6px" />
              <div class="min-w-0">
                <router-link
                  :to="{ path: '/classDetails', query: { id: String(item.courseId) } }"
                  class="break-words text-ink hover:text-main"
                >
                  {{ item.courseName }}
                </router-link>
                <span v-if="item.expired" class="block text-12px text-ink-3">已失效</span>
              </div>
            </div>
            <div class="cart-amount text-danger">
              <div>
                {{ item.nowPrice === 0 ? '免费' : '¥ ' + toYuan(item.nowPrice ?? item.price) }}
              </div>
              <div v-if="savedAmount(item) > 0 && !item.expired" class="mt-3px text-12px">
                比加入时便宜 ¥ {{ toYuan(savedAmount(item)) }}
              </div>
            </div>
            <button
              type="button"
              class="cart-delete border-none bg-transparent px-8px py-6px text-14px text-ink-2 hover:text-danger"
              @click="delHandle(item)"
            >
              删除
            </button>
          </div>
        </CheckboxGroup>
      </template>

      <!-- 购物车数据为空 -->
      <div v-else class="fx-cl-ct py-40px">
        <img :src="cartEmptyImage" alt="" class="w-160px md:w-200px" />
        <div class="mb-23px mt-10px text-center text-14px text-ink-3">
          看到喜欢的课程，点击【加入购物车】，在这里合并购买
        </div>
        <div class="bt h-36px w-122px text-14px leading-36px" @click="router.push('/classSearch')">
          继续逛逛
        </div>
      </div>
    </div>
    <!-- 我的购物车-列表 - end -->

    <!-- 我的购物车-结算 - start -->
    <div
      v-if="carts.length > 0"
      class="mb-40px rounded-8px bg-white px-16px py-16px md:px-30px md:py-20px"
    >
      <div class="flex flex-col gap-12px md:flex-row md:items-center md:justify-between">
        <div class="flex items-center leading-40px">
          <div class="mr-20px flex items-center gap-8px">
            <Checkbox
              v-model="checkAll"
              binary
              :indeterminate="isIndeterminate"
              :disabled="selectableItems.length === 0"
              input-id="carts-check-all"
              @update:model-value="handleCheckAllChange"
            />
            <label for="carts-check-all" class="cursor-pointer">全选</label>
          </div>
          <button
            type="button"
            class="bt bt-grey1 w-110px border-none text-14px leading-35px disabled:opacity-65"
            :disabled="checkedList.length === 0"
            @click="delHandle('all')"
          >
            删除
          </button>
        </div>

        <div class="flex items-end justify-between text-14px md:justify-end">
          <div class="text-left leading-27px md:text-right">
            <p>
              合计：
              <span class="text-20px font-600 text-danger">￥ {{ toYuan(totalAmount) }}</span>
            </p>
            <p class="text-12px text-ink-3 md:text-14px">
              若购买享有优惠，相应金额将在订单结算页面减扣
            </p>
          </div>
          <button
            type="button"
            class="bt bt-red ml-16px h-50px w-105px shrink-0 rounded-50px border-none text-14px leading-50px disabled:opacity-65 md:ml-32px md:w-140px"
            :disabled="checkedList.length === 0"
            @click="goSettlement"
          >
            去下单
          </button>
        </div>
      </div>
    </div>
    <!-- 我的购物车-结算 - end -->
  </div>
</template>

<style lang="scss" scoped>
.cart-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(7rem, 9rem) 4rem;
  align-items: center;
  gap: 1rem;
  padding: 0.85rem 1rem;
}

.cart-grid--header {
  border-radius: 0.55rem;
  background: var(--color-background5);
}

.cart-row {
  border-bottom: 1px solid var(--color-background2);
}

.cart-course {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.75rem;
}

.cart-cover {
  width: 6rem;
  height: 3.75rem;
}

.cart-delete {
  justify-self: start;
}

@media (max-width: 680px) {
  .cart-grid--header {
    display: none;
  }

  .cart-row {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0.45rem 0.7rem;
    padding-inline: 0.1rem;
  }

  .cart-course {
    grid-column: 1 / -1;
  }

  .cart-cover {
    width: 4rem;
    height: 2.6rem;
  }

  .cart-amount {
    padding-inline-start: 2rem;
  }

  .cart-delete {
    justify-self: end;
  }
}
</style>
