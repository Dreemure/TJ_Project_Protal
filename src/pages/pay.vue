<script setup lang="ts">
import { useRouter } from "vur-router"
import { useUserStore } from '../stores/user';

const store = useUserStore()
const router = useRouter()

onBeforeMount(() => {
  if(store.token === "null") router.push("/main")
})

</script>

<template>
  <div id="pay">
    <router-view></router-view>
  </div>
</template>
