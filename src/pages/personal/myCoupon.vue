<script setup lang="ts">
/**
 * 我的优惠券（迁移自 tj-protal/src/pages/personal/myCoupon.vue）。
 *
 * 结构：标题 + 右上两个入口（兑换优惠券 / 使用说明）+ 状态切换（未使用 1 / 已使用 2 / 已过期 3）
 * + 券列表 + 兑换弹窗。
 *
 * 迁移要点：
 *   1. `TableSwitchBar`（老项目从 `./components/TableSwitch.vue` 引的胶囊样式）→ 本目录同名组件；
 *   2. `el-dialog` / `el-input` → PrimeVue `Dialog` / `InputText`；
 *   3. 券的规则文案后端不返回，沿用老项目的做法：拿 `formatRule` 按折扣类型现算
 *      （券对象就是后端 `CouponVO`，`thresholdAmount` / `maxDiscountAmount` 都在里面）；
 *   4. 老项目 `res.data.list.forEach(d => d.rule = formatRule(d))` 在 data 为 null 时会抛，
 *      这里改成安全映射（后端不可用时给空数组，走 Empty 空状态）。
 *
 * 请求处理：列表结果用于渲染，交给 `useRequest`（分页返回 `PageDTO<CouponVO>`；切状态标签走
 * `refreshDeps`），弹窗可见性用 `useBoolean`，兑换按钮直接调用接口（券码校验在提交之前）。
 */
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useBoolean, useRequest } from 'vue-hooks-plus'

import type { CouponVO } from '@/api/class'
import { exchangeCoupon, formatRule, getMyCoupon } from '@/api/class'
import { unwrapData } from '@/api/types'
import type { ApiResponse, PageDTO } from '@/api/types'
import { usePageSeo } from '@/composables/usePageSeo'
import CouponCards from '@/components/CouponCards.vue'
import Empty from '@/components/Empty.vue'
import SkeletonList from '@/components/SkeletonList.vue'
import { getToast } from '@/utils/primevue-feedback'

import CardsTitle from './components/CardsTitle.vue'
import TableSwitch from './components/TableSwitch.vue'
import { PERSONAL_SEO } from './seo'
import type { CouponItem } from './types/myCoupon'

// SEO 文案集中在 ./seo.ts，页面只取自己那一份，避免 12 个页面重复维护同一套文案
const seo = PERSONAL_SEO.myCoupon

// 个人中心属于受保护页面：不索引、不跟踪、不留快照
usePageSeo({
  title: seo.title,
  description: seo.description,
  canonicalPath: seo.path,
  indexing: 'protected',
})

const router = useRouter()

/** 接口返回的原始券：就是后端 `CouponVO` */
type CouponRaw = CouponVO

const tableBar = [
  { id: 1, name: '未使用' },
  { id: 2, name: '已使用' },
  { id: 3, name: '已过期' },
]

const actId = ref(1)

/** 把原始券规整成 CouponItem（补上现算的 rule 文案） */
const toCouponItem = (raw: CouponRaw): CouponItem => ({
  ...raw,
  rule: formatRule({
    discountType: raw.discountType,
    thresholdAmount: raw.thresholdAmount,
    discountValue: raw.discountValue,
    maxDiscountAmount: raw.maxDiscountAmount,
  }),
})

/**
 * 先声明 `mutate` 再解构赋值：`onError` 里引用了同一次解构出来的 `mutate`，
 * 直接解构会让 options → onError → mutate → useRequest 返回类型形成循环推断，
 * tsgo 会把 data 推成 `{}`。前置声明（参数类型与实参 `undefined` 一致）即可打断循环。
 */
let mutate: (data?: CouponItem[] | undefined) => void = () => {}
const {
  data,
  loading,
  run: getMyCouponData,
  mutate: __mutate,
} = useRequest(() => getMyCoupon({ status: actId.value, pageNo: 1, pageSize: 1000 }), {
  // 分页返回是 `PageDTO<CouponVO>`；显式标注入参 + 前置声明 `mutate`，
  // 打断 options → onError → mutate → useRequest 返回类型的循环推断（见 docs/typescript-native-bridge.md 第 4 节）
  formatResult: (res: ApiResponse<PageDTO<CouponVO>>): CouponItem[] =>
    (unwrapData(res)?.list ?? []).map((item) => toCouponItem(item)),
  // 切换状态标签后自动重跑
  refreshDeps: [actId],
  // 拦截器已统一提示，这里沿用原 catch 的兜底：失败时清空，页面走 Empty 空状态
  onError: () => mutate(undefined),
})
mutate = __mutate

const myCoupon = computed<CouponItem[]>(() => data.value ?? [])

const changeTable = (id: number): void => {
  // 赋值即触发上面的 refreshDeps 重新拉取（重复点击当前标签不会再发请求）
  actId.value = id
}

// ---------------- 兑换优惠券 ----------------
const [dialogVisible, { setTrue: openDialog, setFalse: closeDialog }] = useBoolean(false)
const inputVal = ref('')

/** 兑换动作：成功后关闭弹窗、提示并刷新列表 */
const exchangeCouponAction = async (code: string): Promise<void> => {
  try {
    await exchangeCoupon({ code })
    closeDialog()
    getToast()?.add({ severity: 'success', summary: '优惠券兑换成功', life: 3000 })
    getMyCouponData()
  } catch {
    // 拦截器已统一提示
  }
}

/** 先校验券码再提交 */
const exchangeCouponHandle = (): void => {
  const code = inputVal.value.trim()
  if (code === '') {
    getToast()?.add({ severity: 'warn', summary: '请输入正确的优惠券码', life: 3000 })
    return
  }

  void exchangeCouponAction(code)
}
</script>

<template>
  <div id="personal_MyCoupon">
    <div class="mb-20px rounded-8px bg-white px-30px pt-20px pb-30px max-md:(px-15px pb-20px)">
      <div class="fx-sb marg-bt-20 max-md:(flex-col items-start gap-y-8px)">
        <CardsTitle title="我的优惠券" />
        <div class="flex items-center ft-14 max-md:(w-full justify-between)">
          <span class="font-bt" @click="openDialog">兑换优惠券 ></span>
          <span class="font-bt ml-20px" @click="router.push('/personal/myCouponExplain')">
            优惠券使用说明 >
          </span>
        </div>
      </div>

      <TableSwitch :data="tableBar" @change-table="changeTable" />

      <div class="pt-40px max-md:pd-tp-20">
        <SkeletonList v-if="loading" variant="card" :count="4" />
        <div v-else-if="myCoupon.length === 0" class="py-40px"><Empty desc="暂无优惠券" /></div>
        <CouponCards v-else :data="myCoupon" :type="actId" />
      </div>
    </div>

    <!-- 兑换优惠券 -->
    <Dialog
      :visible="dialogVisible"
      header="兑换优惠券"
      modal
      :style="{ width: '30%' }"
      @update:visible="closeDialog"
    >
      <div class="flex items-center ft-14">
        <span class="inline-block w-100px leading-40px">优惠券码：</span>
        <InputText v-model="inputVal" type="text" placeholder="请输入" class="min-w-0 flex-1" />
      </div>
      <template #footer>
        <div class="flex justify-end">
          <div class="marg-rt-20 w-80px" @click="closeDialog">
            <span class="bt bt-grey">取消</span>
          </div>
          <div class="w-80px" @click="exchangeCouponHandle"><span class="bt">兑换</span></div>
        </div>
      </template>
    </Dialog>
  </div>
</template>
