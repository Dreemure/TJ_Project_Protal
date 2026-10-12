import { fileURLToPath } from 'node:url'
import { mergeConfig, defineConfig, configDefaults } from 'vite-plus'
import viteConfig from './vite.config'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      exclude: [...configDefaults.exclude, 'e2e/**'],
      root: fileURLToPath(new URL('./', import.meta.url)),
      // 全局环境垫片：补齐 jsdom 缺失、而第三方组件挂载时就会用到的浏览器 API
      // （目前是 PrimeVue Select 依赖的 window.matchMedia）。详见该文件的注释。
      setupFiles: ['./src/__tests__/setup.ts'],
    },
  }),
)
