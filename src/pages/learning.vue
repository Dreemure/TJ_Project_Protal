<script setup lang="ts">
import { useRouter } from "vue-router"
import { useUserStore } from '../stores/user';

const store = useUserStore()
const router = useRouter()

onBeforeMount(() =>{
  if(store.token === "null") router.push("/login")
})
</script>

<template>
  <div id="learning">
    <router-view></router-view>
  </div>
</template>
