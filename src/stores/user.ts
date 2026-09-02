import { ref } from "vue";
import { defineStore } from "pinia";

//语言类型，后续动态增加
export type Locale = "zh" | "ja";

export const useUserStore = defineStore(
  "user",
  () => {
    const token = ref("null");
    const language = ref<Locale>("zh");

    return { token, language };
  },
  {
    persist: true,
  },
);
