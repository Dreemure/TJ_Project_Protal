<script setup lang="ts">
import { useRouter } from "vue-router"
import { useUserStore } from '../stores/user.ts';

const store = useUserStore()
const router = useRouter()

onBeforeMount(() =>{
  if(store.token === "null") router.push("/login")
})
</script>

<template>
  <div id="ask">
    <router-view></router-view>
  </div>
</template>
