<script setup lang="ts">
/**
 * 提问注意事项（迁移自 tj-protal/src/pages/ask/components/AskCareful.vue）
 *
 * 纯静态文案。老项目固定 344px 宽，窄屏会横向溢出，这里改成窄屏整宽。
 */
</script>

<template>
  <div class="h-min w-344px rounded-8px bg-white p-30px text-14px leading-22px max-md:w-full">
    <div class="text-20px font-600">提问注意事项</div>
    <div>
      <p class="my-28px max-md:my-14px">问答禁止这些提问</p>
      <p class="my-28px max-md:my-14px">
        1、禁止发布求职、交易、推广、广告类与问答无关信息将一律清理；
      </p>
      <p class="my-28px max-md:my-14px">
        2、尽可能详细描述您的问题，如标题与内容不符，或与问答无关的信息将被删除扣分；
      </p>
      <p class="my-28px max-md:my-14px">3、问答刷屏用户一律冻结帐号。</p>
    </div>
  </div>
</template>
