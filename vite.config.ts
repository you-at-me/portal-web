import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import { visualizer } from 'rollup-plugin-visualizer'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // 读取本机私密配置（.env.local，不入 Git）；GLM Key 仅存在于 dev server 进程，不下发前端
  const env = loadEnv(mode, process.cwd(), '')
  const glmApiKey = env.VITE_GLM_API_KEY ?? ''
  // 体积分析：npm run build:analyze 生成 dist/stats.html
  const analyze = mode === 'analyze'

  return {
    plugins: [
      vue(),
      // Element Plus 按需引入：模板中的 el-* 组件自动按需注册并注入样式
      Components({ resolvers: [ElementPlusResolver()], dts: 'src/components.d.ts' }),
      ...(analyze
        ? [visualizer({ filename: 'dist/stats.html', gzipSize: true, brotliSize: true, open: false })]
        : []),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      proxy: {
        // 后端就绪后将 VITE_USE_MOCK 置为 false，请求经此代理转发到 recruit-server
        '/api': {
          target: 'http://localhost:8080',
          changeOrigin: true,
        },
        // GLM 开放平台不支持浏览器跨域直连（preflight 无 CORS 头），经同源代理转发；
        // 生产环境请在后端 / 网关配置同样的 /ai-proxy 转发并注入 Authorization
        '/ai-proxy': {
          target: 'https://open.bigmodel.cn',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/ai-proxy/, ''),
          headers: glmApiKey ? { Authorization: `Bearer ${glmApiKey}` } : undefined,
        },
      },
    },
    build: {
      target: 'es2015',
      chunkSizeWarningLimit: 800,
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['vue', 'vue-router', 'pinia', 'axios', 'dayjs'],
          },
        },
      },
    },
  }
})
