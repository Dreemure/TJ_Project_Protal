import { createApp } from "vue";
import { createI18n } from "vue-i18n";
import { createHead } from "@unhead/vue/client";
import { createPinia } from "pinia";
import piniaPluginPersistedstate from "pinia-plugin-persistedstate";
import dayjs from 'dayjs'
import duration from 'dayjs/plugin/duration'

import App from "./App.vue";
import { router } from "./router";

import PrimeVue from "primevue/config";
import Aura from "@primeuix/themes/aura";
import ToastService from 'primevue/toastservice';
import ConfirmationService from 'primevue/confirmationservice';
import { setFeedbackServices } from './utils/primevue-feedback';
import "virtual:uno.css";
import "./assets/scss/base.scss";

const app = createApp(App);

//多国语言配置
const i18n = createI18n({
  locale: "zh",
  fallbackLocale: "zh",
  messages: {
    zh: {
      message: {
        hello: "hello world",
      },
    },
    ja: {
      message: {
        hello: "こんにちは、世界",
      },
    },
  },
});

// dayjs配置
dayjs.extend(duration) //启动插件

app.use(PrimeVue, {
  theme: {
    preset: Aura,
  },
  license:
    "eyJpZCI6IjE2OWYyNGUxLWQ2MDMtNDAxMC05MzYyLThmZGI1NWU1NWYxZCIsInByb2R1Y3QiOiJwcmltZXVpIiwidGllciI6ImNvbW11bml0eSIsInR5cGUiOiJkZXYiLCJpYXQiOjE3ODgzMzM5MjIsImV4cCI6MTgxOTg2OTkyMn0.PepI5MZswuQhZVRpB2kr98S0VwIeAorfBVQeBpqqZtVdaLiFTTAush7BLimtw8qgs22exdX7wE6KCCnQ352GDA",
});
app.use(ToastService);
app.use(ConfirmationService);

// 把全局的 toast / confirm 实例注册到桥接模块中
setFeedbackServices(
  app.config.globalProperties.$toast,
  app.config.globalProperties.$confirm
);

const head = createHead();
const pinia = createPinia();

pinia.use(piniaPluginPersistedstate);

app.use(pinia);
app.use(head);
app.use(router);

//--- 挂载后，立即用 Store 中的值覆盖 i18n 的 locale ---
import { useUserStore } from "./stores/user";
const user_store = useUserStore();
i18n.global.locale = user_store.language;
app.use(i18n);

app.mount("#app");
