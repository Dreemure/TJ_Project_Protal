/**
 * ============================================================
 *  primevue-feedback.ts
 *  —— PrimeVue 反馈组件的「跨模块调用桥」
 * ============================================================
 *
 *  【问题】
 *  PrimeVue 的 Toast / ConfirmDialog 不像 Element Plus 那样提供
 *  可以随处调用的全局函数（如 ElMessage、ElMessageBox）。
 *
 *  它用的是「Service + 组件」模式：
 *      - useToast()   → toast.add(...)        控制提示
 *      - useConfirm() → confirm.require(...)  控制确认框
 *
 *  这两个方法底层依赖 Vue 的 inject()，只能在组件的 setup() 里调用。
 *  一旦离开组件环境（比如 axios 拦截器、路由守卫、普通工具函数），
 *  直接调用会拿不到实例、报错或静默失败。
 *
 *  【解决】
 *  在应用启动时（main.ts）把 PrimeVue 创建好的 service 实例
 *  通过 setFeedbackServices() 存到本模块的变量里；
 *  之后任何地方都能通过 getToast() / getConfirm() 取出来使用。
 *
 *  本质就是一次「引用转发」：
 *      main.ts 里的实例  →  本模块的变量  →  拦截器 / 工具函数
 *
 *  【使用前提】
 *  1. main.ts 中已经执行过 setFeedbackServices(...)（越早越好）；
 *  2. App.vue 中已经挂载 <Toast /> 和 <ConfirmDialog />，
 *     否则服务收到消息也没有组件负责渲染，界面上不会显示。
 *
 *  【调用示例】
 *      // 提示
 *      getToast()?.add({
 *        severity: 'error',
 *        summary: '请求失败',
 *        detail: '网络异常，请稍后重试',
 *        life: 3000,
 *      });
 *
 *      // 确认框
 *      getConfirm()?.require({
 *        message: '确定要删除吗？',
 *        header: '提示',
 *        icon: 'pi pi-exclamation-triangle',
 *        acceptLabel: '确定',
 *        rejectLabel: '取消',
 *        accept: () => doDelete(),
 *        reject: () => {},
 *      });
 */

import type { ToastServiceMethods } from 'primevue/toastservice';
import type { ConfirmationServiceMethods } from 'primevue/confirmationservice';

/**
 * 缓存的 Toast service 实例。
 * 由 main.ts 通过 setFeedbackServices() 注入，初始化前为 null。
 */
let toastRef: ToastServiceMethods | null = null;

/**
 * 缓存的 Confirm service 实例。
 * 由 main.ts 通过 setFeedbackServices() 注入，初始化前为 null。
 */
let confirmRef: ConfirmationServiceMethods | null = null;

/**
 * 注册 Toast / Confirm 服务实例（仅供 main.ts 调用）。
 *
 * 在 `app.mount()` 之前调用，确保业务代码首次执行时就能取到实例。
 *
 * @param toast   `app.config.globalProperties.$toast`
 * @param confirm `app.config.globalProperties.$confirm`
 *
 * @example
 * // main.ts
 * app.use(PrimeVue);
 * app.use(ToastService);
 * app.use(ConfirmationService);
 *
 * setFeedbackServices(
 *   app.config.globalProperties.$toast,
 *   app.config.globalProperties.$confirm
 * );
 *
 * app.mount('#app');
 */
export function setFeedbackServices(
  toast: ToastServiceMethods,
  confirm: ConfirmationServiceMethods
): void {
  toastRef = toast;
  confirmRef = confirm;
}

/**
 * 获取 Toast service 实例。
 *
 * 返回 null 表示 `setFeedbackServices()` 还没执行过
 * （通常是启动顺序不对，或该模块被早于 main.ts 初始化）。
 *
 * 建议用可选链调用：`getToast()?.add({ ... })`
 */
export function getToast(): ToastServiceMethods | null {
  return toastRef;
}

/**
 * 获取 Confirm service 实例。
 *
 * 返回 null 表示 `setFeedbackServices()` 还没执行过。
 *
 * 建议用可选链调用：`getConfirm()?.require({ ... })`
 */
export function getConfirm(): ConfirmationServiceMethods | null {
  return confirmRef;
}
