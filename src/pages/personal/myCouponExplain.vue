<script setup lang="ts">
/**
 * 优惠券使用说明（迁移自 tj-protal/src/pages/personal/myCouponExplain.vue）。
 *
 * 纯静态文案页：面包屑 + 标题 + 4 组问答（文案与老项目一字不差）。
 * 老项目这一页里有 `getMyCoupon` / `tableBar` / `actId` / `getMyCouponData` 一整套代码，
 * 但模板里一个都没用到（死代码），迁移时不再保留。
 */
import { usePageSeo } from '@/composables/usePageSeo'

import BreadCrumb from './components/BreadCrumb.vue'
import { PERSONAL_SEO } from './seo'

// SEO 文案集中在 ./seo.ts，页面只取自己那一份，避免 12 个页面重复维护同一套文案
const seo = PERSONAL_SEO.myCouponExplain

// 当前在 /personal/ 路径下，跟随个人中心统一不索引
usePageSeo({
  title: seo.title,
  description: seo.description,
  canonicalPath: seo.path,
  indexing: 'protected',
})
</script>

<template>
  <div id="personal_MyCouponExplain">
    <div class="mb-20px rounded-8px bg-white px-30px pt-20px pb-60px max-md:(px-15px pb-30px)">
      <BreadCrumb title="我的优惠券" current="优惠券说明" />

      <div class="mb-30px border-b border-solid border-ink-5 pt-4px pb-25px ft-20 ft-wt-600">
        优惠券使用说明
      </div>

      <div class="marg-bt-20 ft-14 ft-wt-400 text-ink-3 leading-28px">
        <p class="marg-bt-20 mt-20px ft-16 ft-wt-600 text-ink">1.怎样获取优惠券？</p>
        <p>天机学堂会不定期推出课程优惠活动，通过优惠活动可以领取优惠券。</p>

        <p class="marg-bt-20 mt-20px ft-16 ft-wt-600 text-ink">2.怎样使用优惠券？</p>
        <p>
          先领取一张优惠券，然后在对应的课程页面，点击”立即购买“，在支付页面中选择需要使用的优惠券。使用优惠券后，付款“价格”会出现对应的变化。
        </p>

        <p class="marg-bt-20 mt-20px ft-16 ft-wt-600 text-ink">
          3.如果优惠券面额大于课程的价格，可以使用吗？
        </p>
        <p>不可以，优惠券面额≤课程价格时才能使用，购买时最低需支付0.02元。</p>

        <p class="marg-bt-20 mt-20px ft-16 ft-wt-600 text-ink">4.每个人可以领取多少张优惠券？</p>
        <p>每个人可以领取多张优惠券，但同一门课程的相同的优惠券，一个用户只能领取一张。</p>
      </div>
    </div>
  </div>
</template>
