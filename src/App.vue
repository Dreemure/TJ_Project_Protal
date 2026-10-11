<script setup lang="ts">
import Toast from 'primevue/toast'
import ConfirmDialog from 'primevue/confirmdialog'
</script>

<template>
  <router-view></router-view>
  <Toast position="top-right" />
  <!-- 轻量级提示(点击对话框后的显示) position为显示位置  -->
  <ConfirmDialog />
  <!-- 对话框本体 -->
</template>

<style lang="scss" scoped></style>
